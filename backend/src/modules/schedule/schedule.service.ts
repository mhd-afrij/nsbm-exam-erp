import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CheckConflictsInput,
  CreateExamScheduleInput,
  CreateExamSessionInput,
  ExamSessionStatus,
  HallAllocationInput,
  ListExamSchedulesQuery,
  ListExamSessionsQuery,
  UpdateExamScheduleInput,
  UpdateExamSessionInput,
} from './schedule.schemas';

const SESSION_TRANSITIONS: Record<ExamSessionStatus, ExamSessionStatus[]> = {
  draft: ['open', 'closed'],
  open: ['closed', 'draft'],
  closed: ['open'],
};

@Injectable()
export class ScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Exam Sessions ----

  async listSessions(query: ListExamSessionsQuery) {
    const { page, pageSize, search, status } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (status) where.status = status;
    if (search) {
      where.name = { contains: search, mode: 'insensitive' };
    }

    const [data, total] = await Promise.all([
      this.prisma.examSession.findMany({
        where,
        include: {
          _count: {
            select: {
              examSchedules: { where: { deletedAt: null } },
            },
          },
        },
        orderBy: { startDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.examSession.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getSession(id: string) {
    const session = await this.prisma.examSession.findFirst({
      where: { id, deletedAt: null },
      include: {
        _count: {
          select: {
            examSchedules: { where: { deletedAt: null } },
          },
        },
      },
    });
    if (!session) {
      throw new NotFoundException(`ExamSession ${id} not found`);
    }
    return session;
  }

  async createSession(input: CreateExamSessionInput) {
    const dup = await this.prisma.examSession.findFirst({
      where: {
        name: { equals: input.name, mode: 'insensitive' },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (dup) {
      throw new ConflictException(
        `ExamSession "${input.name}" already exists`,
      );
    }

    return this.prisma.examSession.create({
      data: {
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
        status: input.status,
      },
    });
  }

  async updateSession(id: string, input: UpdateExamSessionInput) {
    const existing = await this.getSession(id);

    const nextStart = input.startDate ?? existing.startDate;
    const nextEnd = input.endDate ?? existing.endDate;
    if (nextEnd < nextStart) {
      throw new BadRequestException('endDate must be on or after startDate');
    }

    if (input.name !== undefined) {
      const dup = await this.prisma.examSession.findFirst({
        where: {
          id: { not: id },
          name: { equals: input.name, mode: 'insensitive' },
          deletedAt: null,
        },
        select: { id: true },
      });
      if (dup) {
        throw new ConflictException(
          `ExamSession "${input.name}" already exists`,
        );
      }
    }

    if (input.status !== undefined && input.status !== existing.status) {
      this.assertSessionTransition(
        existing.status as ExamSessionStatus,
        input.status,
      );
    }

    return this.prisma.examSession.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
        ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
  }

  async transitionSessionStatus(id: string, targetStatus: ExamSessionStatus) {
    const existing = await this.getSession(id);
    if (existing.status === targetStatus) {
      return existing;
    }
    this.assertSessionTransition(
      existing.status as ExamSessionStatus,
      targetStatus,
    );

    return this.prisma.examSession.update({
      where: { id },
      data: { status: targetStatus },
    });
  }

  async deleteSession(id: string) {
    await this.getSession(id);

    const activeSchedules = await this.prisma.examSchedule.count({
      where: {
        examSessionId: id,
        deletedAt: null,
        status: { not: 'cancelled' },
      },
    });
    if (activeSchedules > 0) {
      throw new ConflictException(
        `Cannot delete ExamSession ${id} while it has active exam schedules`,
      );
    }

    return this.prisma.examSession.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  private assertSessionTransition(
    current: ExamSessionStatus,
    next: ExamSessionStatus,
  ) {
    const allowed = SESSION_TRANSITIONS[current] ?? [];
    if (!allowed.includes(next)) {
      throw new BadRequestException(
        `Invalid ExamSession status transition from "${current}" to "${next}"`,
      );
    }
  }

  // ---- Exam Schedules ----

  async listSchedules(query: ListExamSchedulesQuery) {
    const {
      page,
      pageSize,
      examSessionId,
      courseOfferingId,
      status,
      search,
      from,
      to,
    } = query;

    const where: Record<string, unknown> = { deletedAt: null };
    if (examSessionId) where.examSessionId = examSessionId;
    if (courseOfferingId) where.courseOfferingId = courseOfferingId;
    if (status) where.status = status;
    if (from || to) {
      where.startsAt = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    }
    if (search) {
      where.OR = [
        {
          courseOffering: {
            course: { code: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          courseOffering: {
            course: { title: { contains: search, mode: 'insensitive' } },
          },
        },
        {
          examSession: { name: { contains: search, mode: 'insensitive' } },
        },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.examSchedule.findMany({
        where,
        include: {
          examSession: {
            select: {
              id: true,
              name: true,
              status: true,
              startDate: true,
              endDate: true,
            },
          },
          courseOffering: {
            include: {
              course: {
                select: { id: true, code: true, title: true, credits: true },
              },
              semester: {
                select: {
                  id: true,
                  semesterNumber: true,
                  academicYear: { select: { id: true, yearLabel: true } },
                },
              },
              _count: {
                select: {
                  enrollments: {
                    where: { deletedAt: null, status: 'enrolled' },
                  },
                },
              },
            },
          },
          hallAllocations: {
            where: { deletedAt: null },
            include: {
              hall: {
                select: { id: true, name: true, building: true, capacity: true },
              },
            },
          },
          _count: {
            select: {
              examRegistrations: { where: { deletedAt: null } },
            },
          },
        },
        orderBy: { startsAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.examSchedule.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getSchedule(id: string) {
    const schedule = await this.prisma.examSchedule.findFirst({
      where: { id, deletedAt: null },
      include: {
        examSession: {
          select: {
            id: true,
            name: true,
            status: true,
            startDate: true,
            endDate: true,
          },
        },
        courseOffering: {
          include: {
            course: {
              select: { id: true, code: true, title: true, credits: true },
            },
            semester: {
              select: {
                id: true,
                semesterNumber: true,
                academicYear: { select: { id: true, yearLabel: true } },
              },
            },
            lecturer: {
              select: {
                id: true,
                staffNo: true,
                user: { select: { id: true, fullName: true, email: true } },
              },
            },
            _count: {
              select: {
                enrollments: {
                  where: { deletedAt: null, status: 'enrolled' },
                },
              },
            },
          },
        },
        hallAllocations: {
          where: { deletedAt: null },
          include: {
            hall: {
              select: { id: true, name: true, building: true, capacity: true },
            },
          },
        },
        invigilatorAssignments: {
          where: { deletedAt: null },
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            hall: { select: { id: true, name: true, building: true } },
          },
        },
      },
    });
    if (!schedule) {
      throw new NotFoundException(`ExamSchedule ${id} not found`);
    }
    return schedule;
  }

  async createSchedule(input: CreateExamScheduleInput) {
    const session = await this.prisma.examSession.findFirst({
      where: { id: input.examSessionId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!session) {
      throw new NotFoundException(
        `ExamSession ${input.examSessionId} not found`,
      );
    }
    if (session.status === 'closed') {
      throw new BadRequestException(
        'Cannot create schedule in a closed exam session',
      );
    }

    const offering = await this.prisma.courseOffering.findFirst({
      where: { id: input.courseOfferingId, deletedAt: null },
      select: { id: true },
    });
    if (!offering) {
      throw new NotFoundException(
        `CourseOffering ${input.courseOfferingId} not found`,
      );
    }

    await this.validateHallAllocations(
      input.hallAllocations,
      input.startsAt,
      input.endsAt,
    );

    const created = await this.prisma.$transaction(async (tx) => {
      const schedule = await tx.examSchedule.create({
        data: {
          examSessionId: input.examSessionId,
          courseOfferingId: input.courseOfferingId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          status: input.status,
        },
      });

      if (input.hallAllocations.length > 0) {
        await tx.hallAllocation.createMany({
          data: input.hallAllocations.map((a) => ({
            examScheduleId: schedule.id,
            hallId: a.hallId,
            allocatedCapacity: a.allocatedCapacity,
            startsAt: a.startsAt ?? input.startsAt,
            endsAt: a.endsAt ?? input.endsAt,
          })),
        });
      }

      return schedule;
    });

    return this.getSchedule(created.id);
  }

  async updateSchedule(id: string, input: UpdateExamScheduleInput) {
    const existing = await this.getSchedule(id);
    if (existing.status === 'completed' || existing.status === 'cancelled') {
      throw new BadRequestException(
        `Cannot update a ${existing.status} exam schedule`,
      );
    }

    const nextStartsAt = input.startsAt ?? existing.startsAt;
    const nextEndsAt = input.endsAt ?? existing.endsAt;
    if (nextEndsAt <= nextStartsAt) {
      throw new BadRequestException('endsAt must be after startsAt');
    }

    if (
      input.examSessionId !== undefined &&
      input.examSessionId !== existing.examSessionId
    ) {
      const session = await this.prisma.examSession.findFirst({
        where: { id: input.examSessionId, deletedAt: null },
        select: { id: true, status: true },
      });
      if (!session) {
        throw new NotFoundException(
          `ExamSession ${input.examSessionId} not found`,
        );
      }
      if (session.status === 'closed') {
        throw new BadRequestException(
          'Cannot move schedule to a closed exam session',
        );
      }
    }

    if (
      input.courseOfferingId !== undefined &&
      input.courseOfferingId !== existing.courseOfferingId
    ) {
      const offering = await this.prisma.courseOffering.findFirst({
        where: { id: input.courseOfferingId, deletedAt: null },
        select: { id: true },
      });
      if (!offering) {
        throw new NotFoundException(
          `CourseOffering ${input.courseOfferingId} not found`,
        );
      }
    }

    if (input.hallAllocations !== undefined) {
      await this.validateHallAllocations(
        input.hallAllocations,
        nextStartsAt,
        nextEndsAt,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.examSchedule.update({
        where: { id },
        data: {
          ...(input.examSessionId !== undefined
            ? { examSessionId: input.examSessionId }
            : {}),
          ...(input.courseOfferingId !== undefined
            ? { courseOfferingId: input.courseOfferingId }
            : {}),
          ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
          ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        },
      });

      if (input.hallAllocations !== undefined) {
        await tx.hallAllocation.deleteMany({
          where: { examScheduleId: id },
        });
        if (input.hallAllocations.length > 0) {
          await tx.hallAllocation.createMany({
            data: input.hallAllocations.map((a) => ({
              examScheduleId: id,
              hallId: a.hallId,
              allocatedCapacity: a.allocatedCapacity,
              startsAt: a.startsAt ?? nextStartsAt,
              endsAt: a.endsAt ?? nextEndsAt,
            })),
          });
        }
      } else if (input.startsAt !== undefined || input.endsAt !== undefined) {
        await tx.hallAllocation.updateMany({
          where: { examScheduleId: id, deletedAt: null },
          data: { startsAt: nextStartsAt, endsAt: nextEndsAt },
        });
      }
    });

    return this.getSchedule(id);
  }

  async deleteSchedule(id: string) {
    await this.getSchedule(id);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.hallAllocation.updateMany({
        where: { examScheduleId: id, deletedAt: null },
        data: { deletedAt: now },
      }),
      this.prisma.examSchedule.update({
        where: { id },
        data: { deletedAt: now },
      }),
    ]);
    return { id, deleted: true };
  }

  async checkConflicts(input: CheckConflictsInput) {
    const offering = await this.prisma.courseOffering.findFirst({
      where: { id: input.courseOfferingId, deletedAt: null },
      select: { id: true },
    });
    if (!offering) {
      throw new NotFoundException(
        `CourseOffering ${input.courseOfferingId} not found`,
      );
    }

    // 1. Validate halls & check individual hall capacity
    const hallIds = input.hallAllocations.map((a) => a.hallId);
    const uniqueHallIds = Array.from(new Set(hallIds));
    if (uniqueHallIds.length !== hallIds.length) {
      throw new BadRequestException(
        'Duplicate hallId in hallAllocations is not allowed',
      );
    }

    const halls =
      uniqueHallIds.length > 0
        ? await this.prisma.hall.findMany({
            where: { id: { in: uniqueHallIds }, deletedAt: null },
            select: { id: true, name: true, building: true, capacity: true },
          })
        : [];
    const hallMap = new Map(halls.map((h) => [h.id, h]));

    for (const hallId of uniqueHallIds) {
      if (!hallMap.has(hallId)) {
        throw new NotFoundException(`Hall ${hallId} not found`);
      }
    }

    const hallCapacityExceeded: Array<{
      hallId: string;
      hallName: string;
      hallCapacity: number;
      allocatedCapacity: number;
    }> = [];

    for (const alloc of input.hallAllocations) {
      const hall = hallMap.get(alloc.hallId)!;
      if (alloc.allocatedCapacity > hall.capacity) {
        hallCapacityExceeded.push({
          hallId: hall.id,
          hallName: hall.name,
          hallCapacity: hall.capacity,
          allocatedCapacity: alloc.allocatedCapacity,
        });
      }
    }

    // 2. Enrolled students count & timetable clashes
    const enrollments = await this.prisma.studentEnrollment.findMany({
      where: {
        courseOfferingId: input.courseOfferingId,
        deletedAt: null,
        status: 'enrolled',
      },
      select: { studentId: true },
    });
    const enrolledStudentIds = enrollments.map((e) => e.studentId);
    const enrolledCount = enrolledStudentIds.length;
    const totalAllocatedCapacity = input.hallAllocations.reduce(
      (sum, a) => sum + a.allocatedCapacity,
      0,
    );
    const sufficient = totalAllocatedCapacity >= enrolledCount;
    const shortfall = Math.max(0, enrolledCount - totalAllocatedCapacity);

    // 3. Hall time overlap check
    const hallOverlaps: Array<{
      hallId: string;
      hallName: string;
      building: string;
      conflictingScheduleId: string;
      conflictingCourseCode: string;
      conflictingCourseTitle: string;
      startsAt: Date;
      endsAt: Date;
    }> = [];

    for (const alloc of input.hallAllocations) {
      const allocStart = alloc.startsAt ?? input.startsAt;
      const allocEnd = alloc.endsAt ?? input.endsAt;

      const overlapping = await this.prisma.hallAllocation.findMany({
        where: {
          hallId: alloc.hallId,
          deletedAt: null,
          startsAt: { lt: allocEnd },
          endsAt: { gt: allocStart },
          examSchedule: {
            deletedAt: null,
            status: { not: 'cancelled' },
            ...(input.excludeScheduleId
              ? { id: { not: input.excludeScheduleId } }
              : {}),
          },
        },
        include: {
          hall: { select: { id: true, name: true, building: true } },
          examSchedule: {
            include: {
              courseOffering: {
                include: {
                  course: { select: { code: true, title: true } },
                },
              },
            },
          },
        },
      });

      for (const hit of overlapping) {
        hallOverlaps.push({
          hallId: hit.hall.id,
          hallName: hit.hall.name,
          building: hit.hall.building,
          conflictingScheduleId: hit.examScheduleId,
          conflictingCourseCode: hit.examSchedule.courseOffering.course.code,
          conflictingCourseTitle: hit.examSchedule.courseOffering.course.title,
          startsAt: hit.startsAt,
          endsAt: hit.endsAt,
        });
      }
    }

    // 4. Enrolled student timetable clash check
    const studentClashes: Array<{
      conflictingScheduleId: string;
      courseOfferingId: string;
      courseCode: string;
      courseTitle: string;
      startsAt: Date;
      endsAt: Date;
      affectedStudentCount: number;
    }> = [];

    if (enrolledStudentIds.length > 0) {
      const clashingSchedules = await this.prisma.examSchedule.findMany({
        where: {
          deletedAt: null,
          status: { not: 'cancelled' },
          ...(input.excludeScheduleId
            ? { id: { not: input.excludeScheduleId } }
            : {}),
          startsAt: { lt: input.endsAt },
          endsAt: { gt: input.startsAt },
          courseOffering: {
            enrollments: {
              some: {
                studentId: { in: enrolledStudentIds },
                deletedAt: null,
                status: 'enrolled',
              },
            },
          },
        },
        include: {
          courseOffering: {
            include: {
              course: { select: { code: true, title: true } },
              enrollments: {
                where: {
                  studentId: { in: enrolledStudentIds },
                  deletedAt: null,
                  status: 'enrolled',
                },
                select: { studentId: true },
              },
            },
          },
        },
      });

      for (const clash of clashingSchedules) {
        studentClashes.push({
          conflictingScheduleId: clash.id,
          courseOfferingId: clash.courseOfferingId,
          courseCode: clash.courseOffering.course.code,
          courseTitle: clash.courseOffering.course.title,
          startsAt: clash.startsAt,
          endsAt: clash.endsAt,
          affectedStudentCount: clash.courseOffering.enrollments.length,
        });
      }
    }

    const hasConflicts =
      hallOverlaps.length > 0 ||
      studentClashes.length > 0 ||
      !sufficient ||
      hallCapacityExceeded.length > 0;

    return {
      hasConflicts,
      hallOverlaps,
      studentClashes,
      capacityCheck: {
        enrolledCount,
        totalAllocatedCapacity,
        sufficient,
        shortfall,
        hallCapacityExceeded,
      },
    };
  }

  async approveSchedule(id: string) {
    const schedule = await this.getSchedule(id);

    if (schedule.status !== 'draft' && schedule.status !== 'scheduled') {
      throw new BadRequestException(
        `Cannot approve exam schedule in "${schedule.status}" status`,
      );
    }

    if (schedule.hallAllocations.length === 0) {
      throw new BadRequestException(
        'Cannot approve exam schedule without at least one hall allocation',
      );
    }

    const conflicts = await this.checkConflicts({
      excludeScheduleId: id,
      examSessionId: schedule.examSessionId,
      courseOfferingId: schedule.courseOfferingId,
      startsAt: schedule.startsAt,
      endsAt: schedule.endsAt,
      hallAllocations: schedule.hallAllocations.map((a) => ({
        hallId: a.hallId,
        allocatedCapacity: a.allocatedCapacity,
        startsAt: a.startsAt,
        endsAt: a.endsAt,
      })),
    });

    if (conflicts.hasConflicts) {
      throw new ConflictException({
        code: 'SCHEDULE_CONFLICT',
        message: 'Cannot approve exam schedule while conflicts exist',
        conflicts,
      });
    }

    await this.prisma.examSchedule.update({
      where: { id },
      data: { status: 'approved' },
    });

    return this.getSchedule(id);
  }

  async publishSchedule(id: string) {
    const schedule = await this.getSchedule(id);

    if (schedule.status !== 'approved') {
      throw new BadRequestException(
        'Exam schedule must be approved before publishing',
      );
    }

    await this.prisma.examSchedule.update({
      where: { id },
      data: { status: 'published' },
    });

    return this.getSchedule(id);
  }

  private async validateHallAllocations(
    allocations: HallAllocationInput[],
    scheduleStartsAt: Date,
    scheduleEndsAt: Date,
  ) {
    if (allocations.length === 0) return;

    const hallIds = allocations.map((a) => a.hallId);
    const uniqueHallIds = Array.from(new Set(hallIds));
    if (uniqueHallIds.length !== hallIds.length) {
      throw new BadRequestException(
        'Duplicate hallId in hallAllocations is not allowed',
      );
    }

    const halls = await this.prisma.hall.findMany({
      where: { id: { in: uniqueHallIds }, deletedAt: null },
      select: { id: true, name: true, capacity: true },
    });
    const hallMap = new Map(halls.map((h) => [h.id, h]));

    for (const alloc of allocations) {
      const hall = hallMap.get(alloc.hallId);
      if (!hall) {
        throw new NotFoundException(`Hall ${alloc.hallId} not found`);
      }
      if (alloc.allocatedCapacity > hall.capacity) {
        throw new BadRequestException(
          `Allocated capacity (${alloc.allocatedCapacity}) exceeds hall "${hall.name}" capacity (${hall.capacity})`,
        );
      }
      const s = alloc.startsAt ?? scheduleStartsAt;
      const e = alloc.endsAt ?? scheduleEndsAt;
      if (e <= s) {
        throw new BadRequestException(
          `Hall allocation endsAt must be after startsAt for hall "${hall.name}"`,
        );
      }
    }
  }
}
