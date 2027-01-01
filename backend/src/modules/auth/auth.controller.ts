import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { paginationSchema } from '@nsbm/shared';
import { HttpRequest, HttpResponse } from '../../common/types/http.types';
import { z } from 'zod';
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
} from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import { AuthService, CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from './auth.service';

const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  mfaCode: z.string().trim().min(6).max(10).optional(),
});

const mfaVerifySchema = z.object({
  code: z.string().trim().min(6).max(10),
  secret: z.string().trim().min(1).optional(),
});

const loginHistoryQuerySchema = paginationSchema.extend({
  userId: z.string().uuid().optional(),
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Req() req: HttpRequest,
    @Res({ passthrough: true }) res: HttpResponse,
  ) {
    const parsed = loginBodySchema.parse(body);
    const result = await this.authService.login(parsed.email, parsed.password, {
      ipAddress: req.ip,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
      mfaCode: parsed.mfaCode,
    });

    if (result.mfaRequired) {
      return result;
    }

    const isProd = this.configService.get<string>('NODE_ENV') === 'production';

    res.cookie(SESSION_COOKIE_NAME, result.sessionToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      path: '/',
      expires: result.expiresAt,
    });

    res.cookie(CSRF_COOKIE_NAME, result.csrfToken, {
      httpOnly: false,
      secure: isProd,
      sameSite: 'strict',
      path: '/',
      expires: result.expiresAt,
    });

    return {
      mfaRequired: false,
      user: result.user,
      csrfToken: result.csrfToken,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: HttpRequest,
    @Res({ passthrough: true }) res: HttpResponse,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    await this.authService.logout(rawToken, user?.sessionId, user?.id);

    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });

    return { ok: true };
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        status: user.status,
        mfaEnabled: user.mfaEnabled,
        mfaRequired: user.mfaRequired,
      },
      roles: user.roles,
      permissions: user.permissions,
      scopes: user.scopes,
    };
  }

  @Post('mfa/setup')
  @HttpCode(HttpStatus.OK)
  async setupMfa(@CurrentUser('id') userId: string) {
    return this.authService.setupMfa(userId);
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyMfa(@CurrentUser('id') userId: string, @Body() body: unknown) {
    const parsed = mfaVerifySchema.parse(body);
    return this.authService.verifyMfa(userId, parsed.code, parsed.secret);
  }

  @Get('sessions')
  async listSessions(@CurrentUser() user: AuthenticatedUser | undefined) {
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.authService.listSessions(user);
  }

  @Delete('sessions/:id')
  async revokeSession(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.authService.revokeSession(id, user);
  }

  @Get('login-history')
  async getLoginHistory(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Query(new ZodValidationPipe(loginHistoryQuerySchema))
    query: z.infer<typeof loginHistoryQuerySchema>,
  ) {
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    return this.authService.getLoginHistory(user, query);
  }
}
