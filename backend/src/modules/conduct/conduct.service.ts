import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AssignInvigilatorInput,
  CreateIncidentInput,
  MarkAttendanceInput,
} from './conduct.schemas';

@Injectable()
export class ConductService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireExamSchedule(examScheduleId: string) {
    const schedule = await this.prisma.examSchedule.findFirst({
      where: { id: examScheduleId, deletedAt: null },
    });
    if (!schedule) {
      throw new NotFoundException(`Exam schedule ${examScheduleId} not found`);
    }
    if (schedule.status === 'cancelled') {
      throw new BadRequestException(
        `Cannot manage conduct for cancelled exam schedule ${examScheduleId}`,
      );
    }
    return schedule;
  }

  async listInvigilators(examScheduleId: string) {
    await this.requireExamSchedule(examScheduleId);

    const assignments = await this.prisma.invigilatorAssignment.findMany({
      where: { examScheduleId, deletedAt: null },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
        hall: {
          select: { id: true, name: true, building: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return { examScheduleId, data: assignments };
  }

  async assignInvigilator(input: AssignInvigilatorInput) {
    const schedule = await this.requireExamSchedule(input.examScheduleId);
    if (schedule.status === 'completed') {
      throw new ConflictException(
        `Exam schedule ${input.examScheduleId} is already completed`,
      );
    }

    const [user, hall] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: input.userId, deletedAt: null },
        select: { id: true, fullName: true, email: true, status: true },
      }),
      this.prisma.hall.findFirst({
        where: { id: input.hallId, deletedAt: null },
        select: { id: true, name: true, building: true },
      }),
    ]);

    if (!user) {
      throw new NotFoundException(`User ${input.userId} not found`);
    }
    if (!hall) {
      throw new NotFoundException(`Hall ${input.hallId} not found`);
    }

    const duplicate = await this.prisma.invigilatorAssignment.findFirst({
      where: {
        examScheduleId: input.examScheduleId,
        userId: input.userId,
        hallId: input.hallId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException(
        'Invigilator is already assigned to this exam schedule and hall',
      );
    }

    const clash = await this.prisma.invigilatorAssignment.findFirst({
      where: {
        userId: input.userId,
        deletedAt: null,
        examScheduleId: { not: input.examScheduleId },
        examSchedule: {
          deletedAt: null,
          status: { not: 'cancelled' },
          startsAt: { lt: schedule.endsAt },
          endsAt: { gt: schedule.startsAt },
        },
      },
      include: {
        examSchedule: {
          select: { id: true, startsAt: true, endsAt: true },
        },
      },
    });

    if (clash) {
      throw new ConflictException(
        `Invigilator ${user.fullName} has a time clash with exam schedule ${clash.examScheduleId}`,
      );
    }

    return this.prisma.invigilatorAssignment.create({
      data: {
        examScheduleId: input.examScheduleId,
        userId: input.userId,
        hallId: input.hallId,
      },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
        hall: {
          select: { id: true, name: true, building: true },
        },
      },
    });
  }

  async listAttendance(examScheduleId: string) {
    const schedule = await this.requireExamSchedule(examScheduleId);

    const records = await this.prisma.examAttendance.findMany({
      where: { examScheduleId, deletedAt: null },
      include: {
        student: {
          select: {
            id: true,
            registrationNo: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        recorder: {
          select: { id: true, fullName: true, email: true },
        },
      },
      orderBy: { recordedAt: 'asc' },
    });

    return {
      examScheduleId,
      locked: schedule.status === 'completed',
      data: records,
    };
  }

  async markAttendance(user: AuthenticatedUser, input: MarkAttendanceInput) {
    const schedule = await this.requireExamSchedule(input.examScheduleId);
    if (schedule.status === 'completed') {
      throw new ConflictException(
        `Attendance is locked because exam schedule ${input.examScheduleId} is completed`,
      );
    }

    const entries =
      'records' in input
        ? input.records
        : [{ studentId: input.studentId, present: input.present }];

    const uniqueStudentIds = Array.from(
      new Set(entries.map((entry) => entry.studentId)),
    );
    const existingStudents = await this.prisma.student.findMany({
      where: { id: { in: uniqueStudentIds }, deletedAt: null },
      select: { id: true },
    });

    if (existingStudents.length !== uniqueStudentIds.length) {
      const foundIds = new Set(existingStudents.map((s) => s.id));
      const missingId = uniqueStudentIds.find((id) => !foundIds.has(id));
      throw new NotFoundException(`Student ${missingId} not found`);
    }

    const now = new Date();
    const saved = await this.prisma.$transaction(async (tx) => {
      const results = [];
      for (const entry of entries) {
        const record = await tx.examAttendance.upsert({
          where: {
            examScheduleId_studentId: {
              examScheduleId: input.examScheduleId,
              studentId: entry.studentId,
            },
          },
          create: {
            examScheduleId: input.examScheduleId,
            studentId: entry.studentId,
            present: entry.present,
            recordedBy: user.id,
            recordedAt: now,
          },
          update: {
            present: entry.present,
            recordedBy: user.id,
            recordedAt: now,
            deletedAt: null,
          },
        });
        results.push(record);
      }
      return results;
    });

    return {
      examScheduleId: input.examScheduleId,
      count: saved.length,
      records: saved,
    };
  }

  async listIncidents(examScheduleId: string) {
    await this.requireExamSchedule(examScheduleId);

    const incidents = await this.prisma.examIncident.findMany({
      where: { examScheduleId },
      include: {
        hall: {
          select: { id: true, name: true, building: true },
        },
        reporter: {
          select: { id: true, fullName: true, email: true },
        },
      },
      orderBy: { reportedAt: 'asc' },
    });

    return { examScheduleId, data: incidents };
  }

  async createIncident(user: AuthenticatedUser, input: CreateIncidentInput) {
    await this.requireExamSchedule(input.examScheduleId);

    const hall = await this.prisma.hall.findFirst({
      where: { id: input.hallId, deletedAt: null },
      select: { id: true, name: true, building: true },
    });
    if (!hall) {
      throw new NotFoundException(`Hall ${input.hallId} not found`);
    }

    return this.prisma.examIncident.create({
      data: {
        examScheduleId: input.examScheduleId,
        hallId: input.hallId,
        description: input.description,
        reportedBy: user.id,
      },
      include: {
        hall: {
          select: { id: true, name: true, building: true },
        },
        reporter: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });
  }

  async completeConduct(examScheduleId: string) {
    const schedule = await this.requireExamSchedule(examScheduleId);
    if (schedule.status === 'completed') {
      throw new ConflictException(
        `Exam schedule ${examScheduleId} is already completed`,
      );
    }

    const updated = await this.prisma.examSchedule.update({
      where: { id: examScheduleId },
      data: { status: 'completed' },
      select: { id: true, status: true, updatedAt: true },
    });

    return {
      examScheduleId: updated.id,
      status: updated.status,
      locked: true,
      completedAt: updated.updatedAt,
    };
  }
}
