import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateUserInput,
  ListUsersQuery,
  RoleAssignmentInput,
  UpdateUserInput,
} from './users.schemas';

const USER_PUBLIC_SELECT = {
  id: true,
  email: true,
  fullName: true,
  mfaRequired: true,
  status: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  userRoles: {
    where: { deletedAt: null },
    select: {
      id: true,
      scopeType: true,
      scopeId: true,
      role: {
        select: { id: true, code: true, name: true },
      },
    },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(query: ListUsersQuery) {
    const { page, pageSize, search, status } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (status) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_PUBLIC_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: USER_PUBLIC_SELECT,
    });
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }

  async createUser(input: CreateUserInput) {
    const email = input.email.toLowerCase();
    const existing = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(`User with email ${email} already exists`);
    }

    const passwordHash = await argon2.hash(input.password);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const roleRecords = input.roles?.length
        ? await this.resolveRoles(tx, input.roles)
        : [];

      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: input.fullName,
          status: 'active',
        },
        select: { id: true },
      });

      if (roleRecords.length > 0) {
        await tx.userRole.createMany({
          data: roleRecords.map((r) => ({
            userId: created.id,
            roleId: r.roleId,
            scopeType: r.scopeType,
            scopeId: r.scopeId,
          })),
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: created.id },
        select: USER_PUBLIC_SELECT,
      });
    });
  }

  async updateUser(id: string, input: UpdateUserInput) {
    await this.getUser(id);
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      select: USER_PUBLIC_SELECT,
    });
  }

  async deleteUser(id: string) {
    await this.getUser(id);
    await this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'disabled' },
    });
    return { deleted: true, id };
  }

  private assertNotSelfRoleModification(actorId: string | undefined, targetUserId: string): void {
    if (actorId && actorId === targetUserId) {
      throw new ForbiddenException('Users cannot modify their own roles or permissions');
    }
  }

  async replaceUserRoles(
    userId: string,
    roles: RoleAssignmentInput[],
    actorId?: string,
  ) {
    this.assertNotSelfRoleModification(actorId, userId);
    await this.getUser(userId);
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const resolved = await this.resolveRoles(tx, roles);
      await tx.userRole.deleteMany({ where: { userId } });

      if (resolved.length > 0) {
        await tx.userRole.createMany({
          data: resolved.map((r) => ({
            userId,
            roleId: r.roleId,
            scopeType: r.scopeType,
            scopeId: r.scopeId,
          })),
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: USER_PUBLIC_SELECT,
      });
    });
  }

  async assignUserRole(
    userId: string,
    assignment: RoleAssignmentInput,
    actorId?: string,
  ) {
    this.assertNotSelfRoleModification(actorId, userId);
    await this.getUser(userId);
    const [resolved] = await this.resolveRoles(this.prisma, [assignment]);

    const existing = await this.prisma.userRole.findFirst({
      where: {
        userId,
        roleId: resolved.roleId,
        scopeType: resolved.scopeType,
        scopeId: resolved.scopeId,
        deletedAt: null,
      },
    });
    if (existing) {
      throw new ConflictException('Role assignment already exists for this user');
    }

    return this.prisma.userRole.create({
      data: {
        userId,
        roleId: resolved.roleId,
        scopeType: resolved.scopeType,
        scopeId: resolved.scopeId,
      },
      select: {
        id: true,
        userId: true,
        scopeType: true,
        scopeId: true,
        role: { select: { id: true, code: true, name: true } },
      },
    });
  }

  async revokeUserRole(userId: string, userRoleId: string, actorId?: string) {
    this.assertNotSelfRoleModification(actorId, userId);
    const existing = await this.prisma.userRole.findFirst({
      where: { id: userRoleId, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException(`Role assignment ${userRoleId} not found for user ${userId}`);
    }
    await this.prisma.userRole.update({
      where: { id: userRoleId },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id: userRoleId };
  }

  async listRoles() {
    return this.prisma.role.findMany({
      where: { deletedAt: null },
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        rolePermissions: {
          select: {
            accessScope: true,
            permission: { select: { id: true, code: true, description: true } },
          },
        },
      },
    });
  }

  private async resolveRoles(
    tx: Pick<PrismaService, 'role'>,
    assignments: RoleAssignmentInput[],
  ) {
    if (assignments.length === 0) return [];
    const codes = [...new Set(assignments.map((a) => a.role))];
    const dbRoles = await tx.role.findMany({
      where: { code: { in: codes }, deletedAt: null },
      select: { id: true, code: true },
    });
    const byCode = new Map<string, string>(
      dbRoles.map((r: { id: string; code: string }) => [r.code, r.id]),
    );

    return assignments.map((a) => {
      const roleId = byCode.get(a.role);
      if (!roleId) {
        throw new BadRequestException(`Unknown role code: ${a.role}`);
      }
      if (a.scopeType !== 'university' && !a.scopeId) {
        throw new BadRequestException(
          `scopeId is required when scopeType is ${a.scopeType}`,
        );
      }
      return {
        roleId,
        scopeType: a.scopeType,
        scopeId: a.scopeType === 'university' ? null : (a.scopeId ?? null),
      };
    });
  }
}
