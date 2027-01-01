import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { createHash, createHmac, randomBytes } from 'crypto';
import { authenticator } from 'otplib';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';

export const SESSION_COOKIE_NAME = 'nsbm_session';
export const CSRF_COOKIE_NAME = 'nsbm_csrf';

export function normalizeIp(ip?: string | null): string | null {
  if (!ip) return null;
  if (ip.startsWith('::ffff:')) return ip.slice(7);
  return ip;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  generateCsrfToken(sessionToken: string): string {
    const secret =
      this.configService.get<string>('CSRF_SECRET') ??
      this.configService.get<string>('SESSION_SECRET') ??
      'nsbm-csrf-dev-secret';
    return createHmac('sha256', secret).update(sessionToken).digest('hex');
  }

  private getSessionIdleMinutes(): number {
    const raw = Number(this.configService.get<string>('SESSION_IDLE_MINUTES') ?? 30);
    return Number.isFinite(raw) && raw > 0 ? raw : 30;
  }

  private mapAuthenticatedUser(
    user: {
      id: string;
      email: string;
      fullName: string;
      status: string;
      mfaSecret: string | null;
      mfaRequired: boolean;
      userRoles: Array<{
        scopeType: string;
        scopeId: string | null;
        role: {
          code: string;
          deletedAt: Date | null;
          rolePermissions: Array<{
            permission: {
              code: string;
              deletedAt: Date | null;
            };
          }>;
        };
      }>;
    },
    sessionId: string,
  ): AuthenticatedUser {
    const roleSet = new Set<string>();
    const permissionSet = new Set<string>();
    const scopes: AuthenticatedUser['scopes'] = [];

    for (const ur of user.userRoles) {
      if (ur.role.deletedAt) continue;
      roleSet.add(ur.role.code);
      scopes.push({
        roleCode: ur.role.code,
        scopeType: ur.scopeType,
        scopeId: ur.scopeId,
      });
      for (const rp of ur.role.rolePermissions) {
        if (rp.permission.deletedAt) continue;
        permissionSet.add(rp.permission.code);
      }
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
      mfaEnabled: Boolean(user.mfaSecret),
      mfaRequired: user.mfaRequired,
      roles: Array.from(roleSet),
      permissions: Array.from(permissionSet),
      scopes,
      sessionId,
    };
  }

  async login(
    email: string,
    password: string,
    meta: { ipAddress?: string | null; userAgent?: string | null; mfaCode?: string },
  ): Promise<
    | { mfaRequired: true; message: string }
    | {
        mfaRequired: false;
        user: AuthenticatedUser;
        sessionToken: string;
        csrfToken: string;
        expiresAt: Date;
      }
  > {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email: normalizedEmail, deletedAt: null },
      include: {
        userRoles: {
          where: { deletedAt: null },
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    if (user.status === 'disabled') {
      throw new ForbiddenException({
        code: 'ACCOUNT_DISABLED',
        message: 'Your account has been disabled',
      });
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_LOCKED',
        message: 'Account is temporarily locked due to failed login attempts',
      });
    }

    const passwordValid = await argon2.verify(user.passwordHash, password).catch(() => false);
    if (!passwordValid) {
      const maxAttempts = Number(this.configService.get<string>('LOGIN_MAX_ATTEMPTS') ?? 5);
      const lockMinutes = Number(this.configService.get<string>('LOGIN_LOCK_MINUTES') ?? 15);
      const nextCount = user.failedLoginCount + 1;
      const shouldLock = nextCount >= maxAttempts;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: nextCount,
          lockedUntil: shouldLock ? new Date(now.getTime() + lockMinutes * 60_000) : null,
          status: shouldLock ? 'locked' : user.status,
        },
      });

      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const enforceMfa =
      String(this.configService.get<string>('ENFORCE_MFA') ?? 'false').toLowerCase() === 'true';
    const mfaEnabled = Boolean(user.mfaSecret);

    if ((enforceMfa && mfaEnabled) || (user.mfaRequired && mfaEnabled)) {
      if (!meta.mfaCode) {
        return {
          mfaRequired: true,
          message: 'MFA verification code required',
        };
      }

      const isMfaValid = authenticator.verify({
        token: meta.mfaCode,
        secret: user.mfaSecret!,
      });
      if (!isMfaValid) {
        throw new UnauthorizedException({
          code: 'INVALID_MFA_CODE',
          message: 'Invalid MFA verification code',
        });
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        status: 'active',
        lastLoginAt: now,
      },
    });

    const sessionToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(sessionToken);
    const expiresAt = new Date(now.getTime() + this.getSessionIdleMinutes() * 60_000);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        ipAddress: normalizeIp(meta.ipAddress),
        userAgent: meta.userAgent ?? null,
      },
    });

    return {
      mfaRequired: false,
      user: this.mapAuthenticatedUser(user, session.id),
      sessionToken,
      csrfToken: this.generateCsrfToken(sessionToken),
      expiresAt,
    };
  }

  async validateSession(rawToken: string): Promise<AuthenticatedUser | null> {
    if (!rawToken) return null;
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userRoles: {
              where: { deletedAt: null },
              include: {
                role: {
                  include: {
                    rolePermissions: {
                      include: {
                        permission: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      !session.user ||
      session.user.deletedAt ||
      session.user.status === 'disabled'
    ) {
      return null;
    }

    if (now.getTime() - session.lastSeenAt.getTime() > 30_000) {
      const nextExpiry = new Date(now.getTime() + this.getSessionIdleMinutes() * 60_000);
      await this.prisma.session
        .update({
          where: { id: session.id },
          data: { lastSeenAt: now, expiresAt: nextExpiry },
        })
        .catch(() => undefined);
    }

    return this.mapAuthenticatedUser(session.user, session.id);
  }

  async logout(rawToken?: string, sessionId?: string): Promise<void> {
    const now = new Date();
    if (rawToken) {
      await this.prisma.session.updateMany({
        where: { tokenHash: this.hashToken(rawToken), revokedAt: null },
        data: { revokedAt: now },
      });
      return;
    }
    if (sessionId) {
      await this.prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
    }
  }

  async setupMfa(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'User not found',
      });
    }

    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.email, 'NSBM Exam ERP', secret);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaSecret: secret },
    });

    return { secret, otpauthUrl };
  }

  async verifyMfa(
    userId: string,
    code: string,
    providedSecret?: string,
  ): Promise<{ verified: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, mfaSecret: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'User not found',
      });
    }

    const secret = providedSecret ?? user.mfaSecret;
    if (!secret) {
      throw new BadRequestException({
        code: 'MFA_NOT_INITIALIZED',
        message: 'MFA setup has not been initiated',
      });
    }

    const isValid = authenticator.verify({ token: code, secret });
    if (!isValid) {
      throw new BadRequestException({
        code: 'INVALID_MFA_CODE',
        message: 'Invalid MFA verification code',
      });
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaSecret: secret, mfaRequired: true },
    });

    return { verified: true };
  }
}
