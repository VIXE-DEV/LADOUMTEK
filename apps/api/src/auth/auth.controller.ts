import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { SessionInfo } from '@ladoumtek/shared';
import { SessionClient } from '../generated/prisma/client';
import { AuthService } from './auth.service';
import { SESSION_COOKIE_NAME } from './auth.constants';
import { AuthenticatedRequest } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterAccountDto } from './dto/register-account.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { SessionGuard } from './session.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('accounts')
  @ApiOperation({ summary: 'Create a generic account' })
  @ApiCreatedResponse({ description: 'Verification email sent' })
  @ApiBadRequestResponse({ description: 'Invalid account data' })
  @ApiConflictResponse({ description: 'Username or email already used' })
  register(@Body() input: RegisterAccountDto): Promise<{ message: string }> {
    return this.authService.register(input);
  }

  @Post('email-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify an account email address' })
  @ApiBadRequestResponse({ description: 'Invalid or expired code' })
  verifyEmail(@Body() input: VerifyEmailDto): Promise<{ message: string }> {
    return this.authService.verifyEmail(input);
  }

  @Post('email-verification/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend an email verification code' })
  resendVerification(
    @Body() input: ResendVerificationDto,
  ): Promise<{ message: string }> {
    return this.authService.resendVerification(input.username);
  }

  @Post('sessions/web')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create a web session using an HttpOnly cookie' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  async createWebSession(
    @Body() input: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ session: SessionInfo }> {
    const created = await this.authService.login(input, SessionClient.WEB);
    this.setSessionCookie(response, created.token);
    return { session: created.session };
  }

  @Post('sessions/mobile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create a mobile session using a bearer token' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  createMobileSession(@Body() input: LoginDto) {
    return this.authService
      .login(input, SessionClient.MOBILE)
      .then((created) => ({
        sessionToken: created.token,
        session: created.session,
      }));
  }

  @Post('guest-sessions/web')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ description: 'Generic guest session created' })
  async createWebGuestSession(
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ session: SessionInfo }> {
    const created = await this.authService.createGuestSession(
      SessionClient.WEB,
    );
    this.setSessionCookie(response, created.token);
    return { session: created.session };
  }

  @Post('guest-sessions/mobile')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ description: 'Generic guest session created' })
  createMobileGuestSession() {
    return this.authService
      .createGuestSession(SessionClient.MOBILE)
      .then((created) => ({
        sessionToken: created.token,
        session: created.session,
      }));
  }

  @Get('session')
  @UseGuards(SessionGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the current session' })
  async getSession(
    @Req() request: AuthenticatedRequest,
  ): Promise<{ session: SessionInfo }> {
    const session = request.authSession!;
    return {
      session: {
        type: session.type,
        client: session.client,
        expiresAt: session.expiresAt,
        account: session.account,
      },
    };
  }

  @Get('profile')
  @UseGuards(SessionGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the current account profile' })
  getProfile(@Req() request: AuthenticatedRequest) {
    const accountId = request.authSession?.accountId;
    if (!accountId) {
      throw new UnauthorizedException('Un compte est requis.');
    }
    return this.authService.getProfile(accountId);
  }

  @Delete('session')
  @UseGuards(SessionGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current session' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.revokeSession(request.authSession!.id);
    response.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
  }

  private setSessionCookie(response: Response, token: string): void {
    response.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
  }
}
