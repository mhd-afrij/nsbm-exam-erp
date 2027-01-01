import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateLecturerInput,
  ListLecturersQuery,
  UpdateLecturerInput,
} from './lecturers.schemas';

const LECTURER_INCLUDE = {
  user: {
    select: { id: true, email: true, fullName: true, status: true },
  },
  department: {
    select: {
      id: true,
      name: true,
      code: true,
      faculty: { select: { id: true, name: true, code: true } },
    },
  },
} as const;

@Injectable()
export class LecturersService {
  constructor(private readonly prisma: PrismaService) {}

  async listLecturers(query: ListLecturersQuery) {
    const { page, pageSize, search, departmentId } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (departmentId) where.departmentId = departmentId;
    if (search) {
      where.OR = [
        { staffNo: { contains: search, mode: 'insensitive' } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.lecturer.findMany({
        where,
        include: LECTURER_INCLUDE,
        orderBy: { staffNo: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.lecturer.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getLecturer(id: string) {
    const lecturer = await this.prisma.lecturer.findFirst({
      where: { id, deletedAt: null },
      include: LECTURER_INCLUDE,
    });
    if (!lecturer) {
      throw new NotFoundException(`Lecturer ${id} not found`);
    }
    return lecturer;
  }

  async createLecturer(input: CreateLecturerInput) {
    const department = await this.prisma.department.findFirst({
      where: { id: input.departmentId, deletedAt: null },
      select: { id: true },
    });
    if (!department) {
      throw new NotFoundException(`Department ${input.departmentId} not found`);
    }

    const staffNo =
      input.staffNo ?? `LEC-${randomBytes(3).toString('hex').toUpperCase()}`;

    const dupStaff = await this.prisma.lecturer.findFirst({
      where: { staffNo, deletedAt: null },
      select: { id: true },
    });
    if (dupStaff) {
      throw new ConflictException(`Lecturer with staffNo ${staffNo} already exists`);
    }

    if (!input.userId && (!input.email || !input.fullName)) {
      throw new BadRequestException(
        'Provide either userId or both email and fullName',
      );
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      let userId = input.userId;

      if (!userId) {
        const email = input.email!.toLowerCase();
        const existingUser = await tx.user.findFirst({
          where: { email, deletedAt: null },
          select: { id: true },
        });
        if (existingUser) {
          throw new ConflictException(`User with email ${email} already exists`);
        }

        const tempPassword = randomBytes(16).toString('hex');
        const passwordHash = await argon2.hash(tempPassword);
        const user = await tx.user.create({
          data: {
            email,
            fullName: input.fullName!,
            passwordHash,
            status: 'active',
          },
          select: { id: true },
        });
        userId = user.id;

        const lecturerRole = await tx.role.findFirst({
          where: { code: 'LECTURER', deletedAt: null },
          select: { id: true },
        });
        if (lecturerRole) {
          await tx.userRole.create({
            data: {
              userId,
              roleId: lecturerRole.id,
              scopeType: 'department',
              scopeId: input.departmentId,
            },
          });
        }
      } else {
        const user = await tx.user.findFirst({
          where: { id: userId, deletedAt: null },
          select: { id: true },
        });
        if (!user) {
          throw new NotFoundException(`User ${userId} not found`);
        }
        const existingLecturer = await tx.lecturer.findFirst({
          where: { userId, deletedAt: null },
          select: { id: true },
        });
        if (existingLecturer) {
          throw new ConflictException('User already has a lecturer profile');
        }
      }

      return tx.lecturer.create({
        data: {
          userId,
          staffNo,
          departmentId: input.departmentId,
        },
        include: LECTURER_INCLUDE,
      });
    });
  }

  async updateLecturer(id: string, input: UpdateLecturerInput) {
    const existing = await this.getLecturer(id);

    if (input.departmentId) {
      const department = await this.prisma.department.findFirst({
        where: { id: input.departmentId, deletedAt: null },
        select: { id: true },
      });
      if (!department) {
        throw new NotFoundException(`Department ${input.departmentId} not found`);
      }
    }

    if (input.staffNo) {
      const dup = await this.prisma.lecturer.findFirst({
        where: { staffNo: input.staffNo, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (dup) {
        throw new ConflictException(
          `Lecturer with staffNo ${input.staffNo} already exists`,
        );
      }
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (input.fullName !== undefined) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { fullName: input.fullName },
        });
      }

      return tx.lecturer.update({
        where: { id },
        data: {
          ...(input.staffNo !== undefined ? { staffNo: input.staffNo } : {}),
          ...(input.departmentId !== undefined
            ? { departmentId: input.departmentId }
            : {}),
        },
        include: LECTURER_INCLUDE,
      });
    });
  }

  async deleteLecturer(id: string) {
    await this.getLecturer(id);
    await this.prisma.lecturer.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }
}
