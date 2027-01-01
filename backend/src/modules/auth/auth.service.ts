import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PERMISSIONS } from '@nsbm/shared';
import { Prisma } from '@prisma/client';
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

  private async buildAuthenticatedUser(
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
  ): Promise<AuthenticatedUser> {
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

    const roles = Array.from(roleSet);
    const allFacultiesRoles = new Set([
      'SUPER_ADMIN',
      'ADMIN',
      'HEAD_OF_EXAMINATIONS',
      'EXAMINATION_OFFICER',
      'ACADEMIC_OFFICER',
    ]);
    const allFacultiesAccess =
      roles.some((role) => allFacultiesRoles.has(role)) ||
      scopes.some((scope) => scope.scopeType === 'university');

    let authorizedFaculties: Array<{ id: string; code: string; name: string }> = [];

    if (allFacultiesAccess) {
      authorizedFaculties =
        (await this.prisma.faculty?.findMany?.({
          where: { deletedAt: null },
          orderBy: { name: 'asc' },
          select: { id: true, code: true, name: true },
        })) ?? [];
    } else {
      const facultyIds = new Set<string>();
      const departmentIds: string[] = [];
      const programmeIds: string[] = [];

      for (const scope of scopes) {
        if (!scope.scopeId) continue;
        if (scope.scopeType === 'faculty') {
          facultyIds.add(scope.scopeId);
        } else if (scope.scopeType === 'department') {
          departmentIds.push(scope.scopeId);
        } else if (scope.scopeType === 'programme') {
          programmeIds.push(scope.scopeId);
        }
      }

      if (departmentIds.length > 0) {
        const departments =
          (await this.prisma.department?.findMany?.({
            where: { id: { in: departmentIds }, deletedAt: null },
            select: { facultyId: true },
          })) ?? [];
        for (const dept of departments) {
          if (dept.facultyId) facultyIds.add(dept.facultyId);
        }
      }

      if (programmeIds.length > 0) {
        const programmes =
          (await this.prisma.programme?.findMany?.({
            where: { id: { in: programmeIds }, deletedAt: null },
            select: { department: { select: { facultyId: true } } },
          })) ?? [];
        for (const prog of programmes) {
          if (prog.department?.facultyId) {
            facultyIds.add(prog.department.facultyId);
          }
        }
      }

      const [student, lecturer] = await Promise.all([
        this.prisma.student?.findFirst?.({
          where: { userId: user.id, deletedAt: null },
          select: {
            programme: {
              select: {
                department: {
                  select: {
                    facultyId: true,
                    faculty: {
                      select: { id: true, code: true, name: true, deletedAt: true },
                    },
                  },
                },
              },
            },
          },
        }),
        this.prisma.lecturer?.findFirst?.({
          where: { userId: user.id, deletedAt: null },
          select: {
            department: {
              select: {
                facultyId: true,
                faculty: {
                  select: { id: true, code: true, name: true, deletedAt: true },
                },
              },
            },
          },
        }),
      ]);

      const studentFaculty = student?.programme?.department?.faculty;
      if (studentFaculty && !studentFaculty.deletedAt) {
        facultyIds.add(studentFaculty.id);
      } else if (student?.programme?.department?.facultyId) {
        facultyIds.add(student.programme.department.facultyId);
      }

      const lecturerFaculty = lecturer?.department?.faculty;
      if (lecturerFaculty && !lecturerFaculty.deletedAt) {
        facultyIds.add(lecturerFaculty.id);
      } else if (lecturer?.department?.facultyId) {
        facultyIds.add(lecturer.department.facultyId);
      }

      if (facultyIds.size > 0) {
        authorizedFaculties =
          (await this.prisma.faculty?.findMany?.({
            where: { id: { in: Array.from(facultyIds) }, deletedAt: null },
            orderBy: { name: 'asc' },
            select: { id: true, code: true, name: true },
          })) ?? [];
      }
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
      mfaEnabled: Boolean(user.mfaSecret),
      mfaRequired: user.mfaRequired,
      roles,
      permissions: Array.from(permissionSet),
      scopes,
      sessionId,
      allFacultiesAccess,
      authorizedFaculties,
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

      if (shouldLock) {
        this.recordAuthAudit(user.id, 'AUTH_LOCKOUT', meta.ipAddress, {
          email: user.email,
          failedLoginCount: nextCount,
        });
      }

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

    this.recordAuthAudit(user.id, 'AUTH_LOGIN', meta.ipAddress, {
      sessionId: session.id,
    });

    return {
      mfaRequired: false,
      user: await this.buildAuthenticatedUser(user, session.id),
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

    return this.buildAuthenticatedUser(session.user, session.id);
  }

  async logout(rawToken?: string, sessionId?: string, userId?: string): Promise<void> {
    const now = new Date();
    if (rawToken) {
      await this.prisma.session.updateMany({
        where: { tokenHash: this.hashToken(rawToken), revokedAt: null },
        data: { revokedAt: now },
      });
      this.recordAuthAudit(userId ?? null, 'AUTH_LOGOUT', null, {
        sessionId: sessionId ?? null,
      });
      return;
    }
    if (sessionId) {
      await this.prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
      this.recordAuthAudit(userId ?? null, 'AUTH_LOGOUT', null, { sessionId });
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

  private isSessionAdmin(user: AuthenticatedUser): boolean {
    return (
      user.roles.includes('SUPER_ADMIN') ||
      user.permissions.includes(PERMISSIONS.AUTH_MANAGE_USERS)
    );
  }

  private recordAuthAudit(
    actorId: string | null,
    action: string,
    ipAddress?: string | null,
    after?: Record<string, unknown>,
  ): void {
    const auditModel = (this.prisma as unknown as {
      auditLog?: { create: (args: unknown) => Promise<unknown> };
    }).auditLog;
    if (!auditModel?.create) return;

    void auditModel
      .create({
        data: {
          actorId,
          action,
          entityType: 'auth',
          entityId: actorId,
          after: (after as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          ipAddress: normalizeIp(ipAddress),
        },
      })
      .catch(() => undefined);
  }

  async listSessions(user: AuthenticatedUser) {
    const now = new Date();
    const where = this.isSessionAdmin(user)
      ? { revokedAt: null, expiresAt: { gt: now } }
      : { userId: user.id, revokedAt: null, expiresAt: { gt: now } };

    const sessions = await this.prisma.session.findMany({
      where,
      select: {
        id: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
        lastSeenAt: true,
        expiresAt: true,
        ipAddress: true,
        userAgent: true,
        revokedAt: true,
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
          },
        },
      },
      orderBy: { lastSeenAt: 'desc' },
    });

    const data = sessions.map((s) => ({
      ...s,
      isCurrent: s.id === user.sessionId,
    }));

    return { data, total: data.length };
  }

  async revokeSession(sessionId: string, user: AuthenticatedUser) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true, revokedAt: true },
    });

    if (!session) {
      throw new NotFoundException(`Session ${sessionId} not found`);
    }

    if (session.userId !== user.id && !this.isSessionAdmin(user)) {
      throw new ForbiddenException('You can only revoke your own sessions');
    }

    if (session.revokedAt) {
      return { revoked: true, id: session.id, revokedAt: session.revokedAt };
    }

    const revokedAt = new Date();
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt },
    });

    return { revoked: true, id: session.id, revokedAt };
  }

  async getLoginHistory(
    user: AuthenticatedUser,
    query: { page: number; pageSize: number; userId?: string },
  ) {
    const { page, pageSize, userId } = query;
    const isAdmin =
      this.isSessionAdmin(user) ||
      user.permissions.includes(PERMISSIONS.AUDIT_READ);

    const eventFilter = {
      OR: [
        { action: { in: ['AUTH_LOGIN', 'AUTH_LOGOUT', 'AUTH_LOCKOUT'] } },
        {
          entityType: 'auth',
          OR: [
            { action: { contains: 'login', mode: 'insensitive' as const } },
            { action: { contains: 'logout', mode: 'insensitive' as const } },
            { action: { contains: 'lockout', mode: 'insensitive' as const } },
          ],
        },
      ],
    };

    const targetActorId = isAdmin ? userId : user.id;
    const where = targetActorId
      ? { AND: [eventFilter, { actorId: targetActorId }] }
      : eventFilter;

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: {
          actor: { select: { id: true, email: true, fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }
}
