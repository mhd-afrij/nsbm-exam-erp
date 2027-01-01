import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { HttpRequest } from '../types/http.types';
import { AuthService, SESSION_COOKIE_NAME } from '../../modules/auth/auth.service';
import {
  IS_PUBLIC_KEY,
  PERMISSION_KEY,
} from '../decorators/require-permission.decorator';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<HttpRequest>();

    const sessionToken = request.cookies?.[SESSION_COOKIE_NAME] as string | undefined;

    if (!request.user) {
      if (!sessionToken) {
        throw new UnauthorizedException({
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        });
      }

      const user = await this.authService.validateSession(sessionToken);
      if (!user) {
        throw new UnauthorizedException({
          code: 'SESSION_EXPIRED',
          message: 'Session is invalid or expired',
        });
      }
      request.user = user;
    }

    const csrfHeader = request.headers['x-csrf-token'];
    if (
      MUTATING_METHODS.has(request.method.toUpperCase()) &&
      typeof csrfHeader === 'string' &&
      sessionToken
    ) {
      const expected = this.authService.generateCsrfToken(sessionToken);
      if (csrfHeader !== expected) {
        throw new ForbiddenException({
          code: 'INVALID_CSRF_TOKEN',
          message: 'Invalid CSRF token',
        });
      }
    }

    if (request.user.roles.includes('SUPER_ADMIN')) {
      return true;
    }

    const requiredPermission = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermission) {
      return true;
    }

    if (!request.user.permissions.includes(requiredPermission)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: `Missing required permission: ${requiredPermission}`,
      });
    }

    return true;
  }
}
