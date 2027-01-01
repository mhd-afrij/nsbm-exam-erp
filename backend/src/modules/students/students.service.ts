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
  BulkImportStudentsInput,
  CreateStudentInput,
  ListStudentsQuery,
  UpdateStudentInput,
} from './students.schemas';

const STUDENT_INCLUDE = {
  user: {
    select: { id: true, email: true, fullName: true, status: true },
  },
  programme: {
    select: {
      id: true,
      name: true,
      code: true,
      degreeType: true,
      department: {
        select: {
          id: true,
          name: true,
          code: true,
          faculty: { select: { id: true, name: true, code: true } },
        },
      },
    },
  },
} as const;

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listStudents(query: ListStudentsQuery) {
    const { page, pageSize, search, programmeId, currentYear, status } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (programmeId) where.programmeId = programmeId;
    if (currentYear !== undefined) where.currentYear = currentYear;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { registrationNo: { contains: search, mode: 'insensitive' } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.student.findMany({
        where,
        include: STUDENT_INCLUDE,
        orderBy: { registrationNo: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.student.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getStudent(id: string) {
    const student = await this.prisma.student.findFirst({
      where: { id, deletedAt: null },
      include: STUDENT_INCLUDE,
    });
    if (!student) {
      throw new NotFoundException(`Student ${id} not found`);
    }
    return student;
  }

  async createStudent(input: CreateStudentInput) {
    const programme = await this.prisma.programme.findFirst({
      where: { id: input.programmeId, deletedAt: null },
      select: { id: true },
    });
    if (!programme) {
      throw new NotFoundException(`Programme ${input.programmeId} not found`);
    }

    const dupReg = await this.prisma.student.findFirst({
      where: { registrationNo: input.registrationNo, deletedAt: null },
      select: { id: true },
    });
    if (dupReg) {
      throw new ConflictException(
        `Student with registrationNo ${input.registrationNo} already exists`,
      );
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

        const studentRole = await tx.role.findFirst({
          where: { code: 'STUDENT', deletedAt: null },
          select: { id: true },
        });
        if (studentRole) {
          await tx.userRole.create({
            data: {
              userId,
              roleId: studentRole.id,
              scopeType: 'programme',
              scopeId: input.programmeId,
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
        const existingStudent = await tx.student.findFirst({
          where: { userId, deletedAt: null },
          select: { id: true },
        });
        if (existingStudent) {
          throw new ConflictException('User already has a student profile');
        }
      }

      return tx.student.create({
        data: {
          userId,
          registrationNo: input.registrationNo,
          programmeId: input.programmeId,
          currentYear: input.currentYear,
          status: input.status,
        },
        include: STUDENT_INCLUDE,
      });
    });
  }

  async updateStudent(id: string, input: UpdateStudentInput) {
    const existing = await this.getStudent(id);

    if (input.programmeId) {
      const programme = await this.prisma.programme.findFirst({
        where: { id: input.programmeId, deletedAt: null },
        select: { id: true },
      });
      if (!programme) {
        throw new NotFoundException(`Programme ${input.programmeId} not found`);
      }
    }

    if (input.registrationNo) {
      const dup = await this.prisma.student.findFirst({
        where: {
          registrationNo: input.registrationNo,
          deletedAt: null,
          id: { not: id },
        },
        select: { id: true },
      });
      if (dup) {
        throw new ConflictException(
          `Student with registrationNo ${input.registrationNo} already exists`,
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

      return tx.student.update({
        where: { id },
        data: {
          ...(input.registrationNo !== undefined
            ? { registrationNo: input.registrationNo }
            : {}),
          ...(input.programmeId !== undefined
            ? { programmeId: input.programmeId }
            : {}),
          ...(input.currentYear !== undefined
            ? { currentYear: input.currentYear }
            : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        },
        include: STUDENT_INCLUDE,
      });
    });
  }

  async deleteStudent(id: string) {
    await this.getStudent(id);
    await this.prisma.student.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  async bulkImport(input: BulkImportStudentsInput) {
    const errors: Array<{ index: number; registrationNo: string; message: string }> = [];
    const created: Array<{ id: string; registrationNo: string }> = [];

    for (let i = 0; i < input.students.length; i++) {
      const item = input.students[i];
      try {
        const student = await this.createStudent(item);
        created.push({ id: student.id, registrationNo: student.registrationNo });
      } catch (err) {
        errors.push({
          index: i,
          registrationNo: item.registrationNo,
          message: err instanceof Error ? err.message : 'Failed to import student',
        });
      }
    }

    return {
      createdCount: created.length,
      errorCount: errors.length,
      created,
      errors,
    };
  }
}
