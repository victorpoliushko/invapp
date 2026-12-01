import { BadRequestException, ConflictException, HttpStatus, Logger, HttpException, Inject, Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { RegisterDto } from './dto/Register.dto';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';
import { getReasonPhrase, StatusCodes } from 'http-status-codes';
import refreshJwtConfig from '../config/refresh-jwt-config';
import { ConfigType } from '@nestjs/config';
import { jwtConstants } from './constants';
import * as argon2 from 'argon2';
import { CurrentUser } from './types/current-user';
import { CreateUserDto } from 'src/users/dto/CreateUser.dto';
import { createHash, randomBytes } from 'crypto';
import { MailService } from '../mail/mail.service';
import { verifyAppleIdentityToken } from './apple-identity';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const VERIFY_RESEND_COOLDOWN_MS = 60 * 1000;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export type AuthInput = {
  email: string;
  password: string;
};

type SignInData = {
  userId: string;
  username: string;
};

type AuthResult = {
  accessToken: string;
  userId: string;
  username: string;
  expiresIn: string;
  refreshToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    private userService: UsersService,
    private jwtService: JwtService,

    @Inject(refreshJwtConfig.KEY) private refreshTokenConfig: ConfigType<typeof refreshJwtConfig>,
    private mailService: MailService,
  ) {}

  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.userService.getUserByEmail(email.trim().toLowerCase());
    if (!user) return;

    const token = randomBytes(32).toString('base64url');
    await this.userService.setPasswordResetToken(user.id, hashToken(token), new Date(Date.now() + RESET_TOKEN_TTL_MS));

    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    await this.mailService.sendPasswordReset(user.email, `${frontendUrl}/reset-password?token=${token}`);
  }

  async sendEmailVerification(userId: string): Promise<void> {
    const user = await this.userService.getUserById(userId);
    if (!user || user.emailVerifiedAt) return;

    const issuedAt = user.emailVerificationExpiresAt ? user.emailVerificationExpiresAt.getTime() - VERIFY_TOKEN_TTL_MS : 0;
    if (Date.now() - issuedAt < VERIFY_RESEND_COOLDOWN_MS) {
      throw new HttpException('Please wait a minute before asking for another email', HttpStatus.TOO_MANY_REQUESTS);
    }

    const token = randomBytes(32).toString('base64url');
    await this.userService.setEmailVerificationToken(user.id, hashToken(token), new Date(Date.now() + VERIFY_TOKEN_TTL_MS));

    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    await this.mailService.sendEmailVerification(user.email, `${frontendUrl}/verify-email?token=${token}`);
  }

  async verifyEmail(token: string): Promise<void> {
    const user = await this.userService.findByEmailVerificationToken(hashToken(token));
    if (!user || !user.emailVerificationExpiresAt || user.emailVerificationExpiresAt < new Date()) {
      throw new BadRequestException('This verification link is invalid or has expired');
    }
    await this.userService.markEmailVerified(user.id);
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const user = await this.userService.findByPasswordResetToken(hashToken(token));
    if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt < new Date()) {
      throw new BadRequestException('This reset link is invalid or has expired');
    }
    await this.userService.resetPassword(user.id, password);
  }

  async validateUser(input: AuthInput): Promise<SignInData | null> {
    const user = await this.userService.getUserByEmail(input.email);
    if (!user) {
      throw new HttpException(getReasonPhrase(StatusCodes.NOT_FOUND), StatusCodes.NOT_FOUND);
    }

    const isValid = await bcrypt.compare(input.password, user.password);
    if (!isValid) {
      throw new HttpException(
        getReasonPhrase(StatusCodes.FORBIDDEN),
        StatusCodes.FORBIDDEN
      );
    }

    return { userId: user.id, username: user.username};
  }

  async register(input: RegisterDto): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();

    if (await this.userService.getUserByEmail(email)) {
      throw new ConflictException('An account with this email already exists');
    }
    if (await this.userService.getUserByName(username)) {
      throw new ConflictException('This username is taken');
    }

    const user = await this.userService.create({ username, email, password: input.password, role: Role.USER });
    try {
      await this.sendEmailVerification(user.id);
    } catch (err) {
      new Logger(AuthService.name).error(`Verification email failed for ${user.id}: ${err}`);
    }
    return this.signIn({ userId: user.id, username: user.username });
  }

  async signIn(input: SignInData): Promise<AuthResult> {
    const { username, userId } = input;
    
    try {
      const { accessToken, refreshToken } = await this.generateToken(input);
      const hashedRefreshToken = await argon2.hash(refreshToken);
      await this.userService.updateHashedResfreshToken(userId, hashedRefreshToken);
      return { accessToken, refreshToken, userId, username, expiresIn: jwtConstants.expireIn };
    } catch (e) {
      console.error('JWT Error:', e);
      throw new InternalServerErrorException('Token generation failed');
    }
  }

  async generateToken(input: SignInData) {
    const { username, userId } = input;
    const tokenPayload = {
      userId,
      username
    }

    const [ accessToken, refreshToken ] = await Promise.all([
      await this.jwtService.signAsync(tokenPayload, { expiresIn: jwtConstants.expireIn }),
      await this.jwtService.signAsync(tokenPayload, this.refreshTokenConfig)
    ]);

    return { accessToken, refreshToken };
  }

  async refreshToken(input: SignInData) {
    const { username, userId } = input;

    const { accessToken, refreshToken } = await this.generateToken(input);
    const hashedRefreshToken = await argon2.hash(refreshToken);
    await this.userService.updateHashedResfreshToken(userId, hashedRefreshToken);
    return { accessToken, refreshToken, userId, username, expiresIn: jwtConstants.expireIn };
  }

  async validateRefreshToken(userId: string, token: string) {
    const user = await this.userService.findOne(userId).catch(() => null);

    if (!user || !user.hashedRefreshToken) throw new UnauthorizedException("Invalid refresh token");

    const refreshTokenMatches = await argon2.verify(user.hashedRefreshToken, token);
    if (!refreshTokenMatches) throw new UnauthorizedException("Invalid refresh token");

    return { id: userId, username: user.username };
  }

  async signOut(userId: string): Promise<void> {
    await this.userService.updateHashedResfreshToken(userId, null);
  }

  async validateJwtUser(userId: string) {
    const user = await this.userService.findOne(userId);
    if (!user) throw new HttpException(
      getReasonPhrase(StatusCodes.NOT_FOUND),
      StatusCodes.NOT_FOUND
    );
    const currentUser: CurrentUser = { id: user.id, name: user.username, role: user.role, emailVerified: !!user.emailVerifiedAt };
    return currentUser; 
  }

  async validateGoogleUser(googleUser: CreateUserDto) {
    const user = await this.userService.getUserByEmail(googleUser.email)
    if (user) {
      if (!user.emailVerifiedAt) await this.userService.markEmailVerified(user.id);
      return user;
    }
    return await this.userService.create(googleUser, true);
  }

  // Sign in with Apple: the identity token proves the email, so an existing
  // account with that email is signed in, otherwise a verified one is created.
  async signInWithApple(identityToken: string, givenName?: string): Promise<AuthResult> {
    const { email } = await verifyAppleIdentityToken(identityToken);
    let user: { id: string; username: string; emailVerifiedAt?: Date | null } = await this.userService.getUserByEmail(email);
    if (user) {
      if (!user.emailVerifiedAt) await this.userService.markEmailVerified(user.id);
    } else {
      user = await this.userService.create(
        {
          username: await this.availableUsername(givenName?.trim() || email.split('@')[0]),
          email,
          password: randomBytes(32).toString('base64url'),
          role: Role.USER,
        },
        true,
      );
    }
    return this.signIn({ userId: user.id, username: user.username });
  }

  private async availableUsername(base: string): Promise<string> {
    const name = base.replace(/[^\p{L}\p{N}._-]/gu, '').slice(0, 24) || 'user';
    if (!(await this.userService.getUserByName(name))) return name;
    for (let i = 0; i < 5; i++) {
      const candidate = `${name}${randomBytes(2).toString('hex')}`;
      if (!(await this.userService.getUserByName(candidate))) return candidate;
    }
    return `${name}${randomBytes(6).toString('hex')}`;
  }
}
