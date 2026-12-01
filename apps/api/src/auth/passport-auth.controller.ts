import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { RegisterDto } from './dto/Register.dto';
import { ForgotPasswordDto, ResetPasswordDto, VerifyEmailDto } from './dto/PasswordReset.dto';
import { AllowUnverified } from './decorators/allow-unverified.decorator';
import { AuthService } from './auth.service';
import { PassportLocalGuard } from './guards/passport-local.guard';
import { PassportJwtAuthGuard } from './guards/passport-jwt.guard';
import { StatusCodes } from 'http-status-codes';
import { RefreshAuthGuard } from './guards/refresh-auth/refresh-auth.guard';
import { Public } from './decorators/public.decorator';
import { GoogleAuthGuard } from './guards/google-auth/google-auth.guard';
import { AppleSignInDto } from './dto/AppleSignIn.dto';
import { isAppRedirect } from './app-redirect';
import { EmailThrottle, LoginThrottle, RefreshThrottle, SignupThrottle, TokenThrottle } from '../common/throttle';
@Controller('auth-v2')
export class PassportAuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @HttpCode(HttpStatus.OK)
  @LoginThrottle()
  @Post('login')
  @UseGuards(PassportLocalGuard)
  async login(@Req() req, @Res({ passthrough: true }) res) {
    if (!req.user) {
      throw new HttpException('invalid login credentials', StatusCodes.UNAUTHORIZED);
    }
    
    const { accessToken, refreshToken } = await this.authService.signIn(req.user);

    return { userId: req.user.userId, username: req.user.username, accessToken, refreshToken };
  }

  @Public()
  @SignupThrottle()
  @Post('register')
  async register(@Body() body: RegisterDto) {
    const { accessToken, refreshToken, userId, username } = await this.authService.register(body);
    return { userId, username, accessToken, refreshToken };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @EmailThrottle()
  @Post('forgot-password')
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    await this.authService.requestPasswordReset(body.email);
    return { ok: true };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @TokenThrottle()
  @Post('reset-password')
  async resetPassword(@Body() body: ResetPasswordDto) {
    await this.authService.resetPassword(body.token, body.password);
    return { ok: true };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @TokenThrottle()
  @Post('verify-email')
  async verifyEmail(@Body() body: VerifyEmailDto) {
    await this.authService.verifyEmail(body.token);
    return { ok: true };
  }

  @AllowUnverified()
  @HttpCode(HttpStatus.OK)
  @EmailThrottle()
  @Post('resend-verification')
  async resendVerification(@Req() request) {
    await this.authService.sendEmailVerification(request.user.id);
    return { ok: true };
  }

  @Public()
  @RefreshThrottle()
  @Post('refresh')
  @UseGuards(RefreshAuthGuard)
  refreshToken(@Req() request) {
    return this.authService.refreshToken({ userId: request.user.id, username: request.user.username });
  }

  @AllowUnverified()
  @UseGuards(PassportJwtAuthGuard)
  @Post('logout')
  signOut(@Req() request) {
    this.authService.signOut(request.user.id);
  }

  @Public()
  @UseGuards(GoogleAuthGuard)
  @Get('google/login')
  googleLogin() {
    
  }

  @Public()
  @UseGuards(GoogleAuthGuard)
  @Get('google/callback')
  async googleCallback(@Req() req, @Res() res) {
    const response = await this.authService.signIn({ userId: req.user.id, username: req.user.givenName});
    res.cookie('access_token', response.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: 'lax',
      expires: new Date(Date.now() + 1000 * 60 * 15)
    });
    
    const tokens = `accessToken=${response.accessToken}&refreshToken=${response.refreshToken}&userId=${req.user.id}`;
    const appRedirect = req.query?.state;
    if (isAppRedirect(appRedirect)) {
      return res.redirect(`${appRedirect}${appRedirect.includes('?') ? '&' : '?'}${tokens}`);
    }

    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    res.redirect(`${frontendUrl}/auth-redirect?${tokens}`);
  }

  @Public()
  @LoginThrottle()
  @HttpCode(HttpStatus.OK)
  @Post('apple')
  async appleSignIn(@Body() body: AppleSignInDto) {
    const { accessToken, refreshToken, userId, username } = await this.authService.signInWithApple(
      body.identityToken,
      body.givenName,
    );
    return { userId, username, accessToken, refreshToken };
  }
}
