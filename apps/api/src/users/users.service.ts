import { HttpException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '@prisma/client';
import { CreateUserDto } from './dto/CreateUser.dto';
import * as bcrypt from 'bcrypt';
import { UpdateUserDto } from './dto/UpdateUser.dto';
import { UserDto } from './dto/User.dto';
import { plainToInstance } from 'class-transformer';
import { getReasonPhrase, StatusCodes } from 'http-status-codes';


@Injectable()
export class UsersService {
  constructor(private prismaService: PrismaService) {}

  async getUser(id: string): Promise<UserDto> {
    const user = await this.prismaService.user.findUnique({
      where: { id },
      include: { portfolios: true },
    });
    if (!user) {
      throw new HttpException(getReasonPhrase(StatusCodes.NOT_FOUND), StatusCodes.NOT_FOUND);
    }
    return plainToInstance(UserDto, user);
  }

  async getUserByName(username: string): Promise<User> {
    return await this.prismaService.user.findUnique({
      where: { username },
    });
  }

  async getUserByEmail(email: string): Promise<User> {
    return await this.prismaService.user.findFirst({
      where: { email },
    });
  }

  async findByEmail(email: string): Promise<UserDto> {
    const foundUser = await this.prismaService.user.findFirst({ where: { email } });
    return plainToInstance(UserDto, foundUser)
  }

  async getUserById(id: string): Promise<User | null> {
    return this.prismaService.user.findUnique({ where: { id } });
  }

  async findOne(id: string): Promise<UserDto> {
    return this.prismaService.user.findUniqueOrThrow({ where: { id }});
  }

  async create(input: CreateUserDto, emailVerified = false): Promise<UserDto> {
    const { username, password, email, phoneNumber, role } = input;

    const hashedPassword = await bcrypt.hash(password, 10);

    const createdUser = await this.prismaService.user.create({
      data: {
        username,
        phoneNumber,
        email,
        password: hashedPassword,
        role,
        emailVerifiedAt: emailVerified ? new Date() : null,
      },
    });

    return plainToInstance(UserDto, createdUser);
  }

  async update(id: string, input: UpdateUserDto): Promise<UserDto> {
    const user = await this.prismaService.user.update({
      where: {
        id,
      },
      data: {
        username: input.username,
        phoneNumber: input.phoneNumber,
        role: input.role,
        defaultCurrency: input.defaultCurrency,
      },
    });

    return plainToInstance(UserDto, user);
  }

  async updateHashedResfreshToken(userId: string, hashedRefreshToken: string) {
    return await this.prismaService.user.update({ where: { id: userId }, data: { hashedRefreshToken } });
  }

  async setPasswordResetToken(id: string, tokenHash: string, expiresAt: Date) {
    await this.prismaService.user.update({
      where: { id },
      data: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt },
    });
  }

  async findByPasswordResetToken(tokenHash: string): Promise<User | null> {
    return this.prismaService.user.findUnique({ where: { passwordResetTokenHash: tokenHash } });
  }

  async resetPassword(id: string, password: string) {
    await this.prismaService.user.update({
      where: { id },
      data: {
        password: await bcrypt.hash(password, 10),
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        hashedRefreshToken: null,
      },
    });
  }

  async setEmailVerificationToken(id: string, tokenHash: string, expiresAt: Date) {
    await this.prismaService.user.update({
      where: { id },
      data: { emailVerificationTokenHash: tokenHash, emailVerificationExpiresAt: expiresAt },
    });
  }

  async findByEmailVerificationToken(tokenHash: string): Promise<User | null> {
    return this.prismaService.user.findUnique({ where: { emailVerificationTokenHash: tokenHash } });
  }

  async markEmailVerified(id: string) {
    await this.prismaService.user.update({
      where: { id },
      data: { emailVerifiedAt: new Date(), emailVerificationTokenHash: null, emailVerificationExpiresAt: null },
    });
  }

  async delete(id: string) {
    const prisma = this.prismaService;
    const portfolioId = { in: (await prisma.portfolio.findMany({ where: { userId: id }, select: { id: true } })).map((p) => p.id) };
    await prisma.$transaction([
      prisma.stockTransaction.deleteMany({ where: { portfolioId } }),
      prisma.cryptoTransaction.deleteMany({ where: { portfolioId } }),
      prisma.stockPosition.deleteMany({ where: { portfolioId } }),
      prisma.cryptoPosition.deleteMany({ where: { portfolioId } }),
      prisma.portfolio.deleteMany({ where: { userId: id } }),
      prisma.userSettings.deleteMany({ where: { userId: id } }),
      prisma.investStrategy.deleteMany({ where: { userId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);
  }
}
