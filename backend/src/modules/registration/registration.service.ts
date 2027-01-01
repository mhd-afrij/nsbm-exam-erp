import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PERMISSIONS } from '@nsbm/shared';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import {
  AllocateSeatingInput,
  CreateRegistrationInput,
  EligibilityQuery,
  ListRegistrationsQuery,
  RejectRegistrationInput,
} from './registration.schemas';

const DEFAULT_MIN_ATTENDANCE_PERCENT = 75;
const ATTENDANCE_SETTING_KEY = 'attendance.minimum_percent';

export interface EligibilityEvaluation {
  examScheduleId: string;
  eligible: boolean;
  reasons: string[];
  attendancePercent: number;
  minimumAttendancePercent: number;
}

@Injectable()
export class RegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly settingsService?: SettingsService,
  ) {}

  private isOfficer(user: AuthenticatedUser): boolean {
    return (
      user.roles.includes('SUPER_ADMIN') ||
      user.permissions.includes(PERMISSIONS.REGISTRATION_APPROVE)
    );
  }

  private assertCanManageSeating(user: AuthenticatedUser): void {
    const allowed =
      user.roles.includes('SUPER_ADMIN') ||
      user.permissions.includes(PERMISSIONS.HALL_ALLOCATE) ||
      user.permissions.includes(PERMISSIONS.REGISTRATION_APPROVE);
    if (!allowed) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Missing required permission for seating management',
      });
    }
  }

  private async getMinimumAttendancePercent(): Promise<number> {
    if (this.settingsService) {
      const examConfig = await this.settingsService.getEffectiveValue<
        Record<string, unknown>
      >('settings.examination', {});
      if (
        typeof examConfig.minAttendancePercent === 'number' &&
        Number.isFinite(examConfig.minAttendancePercent)
      ) {
        return examConfig.minAttendancePercent;
      }
    }

    const setting = await this.prisma.systemSetting.findFirst({
      where: { key: ATTENDANCE_SETTING_KEY, deletedAt: null },
      orderBy: { effectiveFrom: 'desc' },
    });

    if (!setting) {
      return DEFAULT_MIN_ATTENDANCE_PERCENT;
    }

    const raw = setting.value;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return raw;
    }
    if (typeof raw === 'string') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) return parsed;
    }
    if (raw && typeof raw === 'object' && 'value' in raw) {
      const nested = Number((raw as { value: unknown }).value);
      if (Number.isFinite(nested)) return nested;
    }

    return DEFAULT_MIN_ATTENDANCE_PERCENT;
  }

  private async resolveStudent(
    user: AuthenticatedUser,
    requestedStudentId?: string,
  ) {
    if (requestedStudentId) {
      const student = await this.prisma.student.findFirst({
        where: { id: requestedStudentId, deletedAt: null },
        include: {
          user: { select: { id: true, email: true, fullName: true } },
          programme: { select: { id: true, name: true, code: true } },
        },
      });
      if (!student) {
        throw new NotFoundException(`Student ${requestedStudentId} not found`);
      }
      if (!this.isOfficer(user) && student.userId !== user.id) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'Cannot access another student record',
        });
      }
      return student;
    }

    const student = await this.prisma.student.findFirst({
      where: { userId: user.id, deletedAt: null },
      include: {
        user: { select: { id: true, email: true, fullName: true } },
        programme: { select: { id: true, name: true, code: true } },
      },
    });
    if (!student) {
      throw new NotFoundException('Student profile not found for current user');
    }
    return student;
  }

  private computeAttendancePercent(
    attendanceRecords: Array<{ present: boolean }>,
  ): number {
    if (attendanceRecords.length === 0) {
      return 100;
    }
    const presentCount = attendanceRecords.filter((r) => r.present).length;
    return Math.round((presentCount / attendanceRecords.length) * 10000) / 100;
  }

  private evaluateScheduleEligibility(
    studentStatus: string,
    schedule: { id: string; status: string; courseOfferingId: string },
    enrollment:
      | {
          status: string;
          attendanceRecords: Array<{ present: boolean }>;
        }
      | undefined,
    minimumAttendancePercent: number,
  ): EligibilityEvaluation {
    const reasons: string[] = [];

    if (studentStatus !== 'active') {
      reasons.push(`Student status is ${studentStatus} (must be active)`);
    }

    if (schedule.status !== 'scheduled' && schedule.status !== 'approved') {
      reasons.push(
        `Exam schedule status is ${schedule.status} (must be scheduled or approved)`,
      );
    }

    let attendancePercent = 0;
    if (!enrollment || enrollment.status !== 'enrolled') {
      reasons.push('No active enrollment in course offering');
    } else {
      attendancePercent = this.computeAttendancePercent(
        enrollment.attendanceRecords,
      );
      if (attendancePercent < minimumAttendancePercent) {
        reasons.push(
          `Attendance ${attendancePercent}% is below minimum required ${minimumAttendancePercent}%`,
        );
      }
    }

    return {
      examScheduleId: schedule.id,
      eligible: reasons.length === 0,
      reasons,
      attendancePercent,
      minimumAttendancePercent,
    };
  }

  private parseAdmissionCardKey(fileKey: string): {
    cardNumber: string;
    verificationHash: string;
  } {
    const [cardNumber = fileKey, verificationHash = ''] = fileKey.split(':');
    return { cardNumber, verificationHash };
  }

  private formatAdmissionCard(card: {
    id: string;
    examRegistrationId: string;
    fileKey: string;
    issuedAt: Date;
    revokedAt: Date | null;
  }) {
    const { cardNumber, verificationHash } = this.parseAdmissionCardKey(
      card.fileKey,
    );
    return {
      ...card,
      cardNumber,
      verificationHash,
    };
  }

  async getEligibility(user: AuthenticatedUser, query: EligibilityQuery) {
    const student = await this.resolveStudent(user, query.studentId);
    const minimumAttendancePercent = await this.getMinimumAttendancePercent();

    const [enrollments, schedules, existingRegistrations] = await Promise.all([
      this.prisma.studentEnrollment.findMany({
        where: { studentId: student.id, deletedAt: null },
        include: {
          attendanceRecords: {
            where: { deletedAt: null },
            select: { present: true },
          },
        },
      }),
      this.prisma.examSchedule.findMany({
        where: { deletedAt: null },
        include: {
          examSession: {
            select: { id: true, name: true, startDate: true, endDate: true, status: true },
          },
          courseOffering: {
            include: {
              course: { select: { id: true, code: true, title: true, credits: true } },
              semester: { select: { id: true, semesterNumber: true } },
            },
          },
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.examRegistration.findMany({
        where: {
          studentId: student.id,
          deletedAt: null,
          status: { not: 'cancelled' },
        },
      }),
    ]);

    const enrollmentByOffering = new Map(
      enrollments.map((e) => [e.courseOfferingId, e]),
    );
    const registrationBySchedule = new Map(
      existingRegistrations.map((r) => [r.examScheduleId, r]),
    );

    const eligible: Array<Record<string, unknown>> = [];
    const ineligible: Array<Record<string, unknown>> = [];
    const registered: Array<Record<string, unknown>> = [];

    for (const schedule of schedules) {
      const enrollment = enrollmentByOffering.get(schedule.courseOfferingId);
      const existingReg = registrationBySchedule.get(schedule.id);

      // Only include schedules for courses the student is enrolled in, or already registered for, or open scheduled/approved exams
      const isOpenSchedule =
        schedule.status === 'scheduled' || schedule.status === 'approved';
      if (!enrollment && !existingReg && !isOpenSchedule) {
        continue;
      }

      const evaluation = this.evaluateScheduleEligibility(
        student.status,
        schedule,
        enrollment,
        minimumAttendancePercent,
      );

      const entry = {
        ...evaluation,
        examSchedule: schedule,
      };

      if (existingReg) {
        registered.push({
          ...entry,
          registration: existingReg,
        });
      } else if (evaluation.eligible) {
        eligible.push(entry);
      } else {
        ineligible.push(entry);
      }
    }

    return {
      studentId: student.id,
      minimumAttendancePercent,
      eligible,
      ineligible,
      registered,
    };
  }

  async createRegistration(
    user: AuthenticatedUser,
    input: CreateRegistrationInput,
  ) {
    const student = await this.resolveStudent(user, input.studentId);

    const existing = await this.prisma.examRegistration.findFirst({
      where: {
        examScheduleId: input.examScheduleId,
        studentId: student.id,
        deletedAt: null,
        status: { not: 'cancelled' },
      },
      include: {
        examSchedule: {
          include: {
            courseOffering: { include: { course: true } },
            examSession: true,
          },
        },
        student: {
          select: { id: true, registrationNo: true, userId: true },
        },
      },
    });

    if (existing) {
      return { ...existing, idempotent: true };
    }

    const schedule = await this.prisma.examSchedule.findFirst({
      where: { id: input.examScheduleId, deletedAt: null },
      select: { id: true, status: true, courseOfferingId: true },
    });
    if (!schedule) {
      throw new NotFoundException(
        `ExamSchedule ${input.examScheduleId} not found`,
      );
    }

    const [minimumAttendancePercent, enrollment] = await Promise.all([
      this.getMinimumAttendancePercent(),
      this.prisma.studentEnrollment.findFirst({
        where: {
          studentId: student.id,
          courseOfferingId: schedule.courseOfferingId,
          deletedAt: null,
        },
        include: {
          attendanceRecords: {
            where: { deletedAt: null },
            select: { present: true },
          },
        },
      }),
    ]);

    const evaluation = this.evaluateScheduleEligibility(
      student.status,
      schedule,
      enrollment ?? undefined,
      minimumAttendancePercent,
    );

    if (!evaluation.eligible) {
      throw new BadRequestException({
        code: 'NOT_ELIGIBLE',
        message: evaluation.reasons.join('; '),
        reasons: evaluation.reasons,
        attendancePercent: evaluation.attendancePercent,
        minimumAttendancePercent: evaluation.minimumAttendancePercent,
      });
    }

    return this.prisma.examRegistration.create({
      data: {
        examScheduleId: input.examScheduleId,
        studentId: student.id,
        status: 'pending',
      },
      include: {
        examSchedule: {
          include: {
            courseOffering: { include: { course: true } },
            examSession: true,
          },
        },
        student: {
          select: { id: true, registrationNo: true, userId: true },
        },
      },
    });
  }

  async listRegistrations(
    user: AuthenticatedUser,
    query: ListRegistrationsQuery,
  ) {
    const { page, pageSize, scheduleId, examScheduleId, studentId, status } =
      query;
    const isOfficer = this.isOfficer(user);
    const hasCreatePermission = user.permissions.includes(
      PERMISSIONS.REGISTRATION_CREATE,
    );

    if (!isOfficer && !hasCreatePermission) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Missing required permission to list registrations',
      });
    }

    const where: Record<string, unknown> = { deletedAt: null };
    const effectiveScheduleId = scheduleId ?? examScheduleId;
    if (effectiveScheduleId) where.examScheduleId = effectiveScheduleId;
    if (status) where.status = status;

    if (isOfficer) {
      if (studentId) where.studentId = studentId;
    } else {
      const ownStudent = await this.resolveStudent(user);
      if (studentId && studentId !== ownStudent.id) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'Cannot list registrations for another student',
        });
      }
      where.studentId = ownStudent.id;
    }

    const [data, total] = await Promise.all([
      this.prisma.examRegistration.findMany({
        where,
        include: {
          student: {
            select: {
              id: true,
              registrationNo: true,
              user: { select: { id: true, fullName: true, email: true } },
            },
          },
          examSchedule: {
            include: {
              examSession: { select: { id: true, name: true } },
              courseOffering: {
                include: {
                  course: { select: { id: true, code: true, title: true } },
                },
              },
            },
          },
          admissionCards: {
            where: { deletedAt: null, revokedAt: null },
            orderBy: { issuedAt: 'desc' },
          },
        },
        orderBy: { registeredAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.examRegistration.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async approveRegistration(id: string) {
    const registration = await this.prisma.examRegistration.findFirst({
      where: { id, deletedAt: null },
      include: {
        admissionCards: {
          where: { deletedAt: null, revokedAt: null },
          orderBy: { issuedAt: 'desc' },
        },
      },
    });
    if (!registration) {
      throw new NotFoundException(`ExamRegistration ${id} not found`);
    }

    if (
      registration.status === 'cancelled' ||
      registration.status === 'rejected'
    ) {
      throw new BadRequestException(
        `Cannot approve registration with status ${registration.status}`,
      );
    }

    if (
      registration.status === 'approved' &&
      registration.admissionCards.length > 0
    ) {
      return {
        registration,
        admissionCard: this.formatAdmissionCard(registration.admissionCards[0]),
      };
    }

    const issuedAt = new Date();
    const cardNumber = `AC-${registration.examScheduleId.slice(0, 8).toUpperCase()}-${registration.id.slice(0, 8).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;
    const verificationHash = createHash('sha256')
      .update(
        `${registration.id}:${registration.examScheduleId}:${registration.studentId}:${cardNumber}:${issuedAt.toISOString()}`,
      )
      .digest('hex');
    const fileKey = `${cardNumber}:${verificationHash}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedRegistration = await tx.examRegistration.update({
        where: { id: registration.id },
        data: { status: 'approved' },
      });

      const admissionCard = await tx.admissionCard.create({
        data: {
          examRegistrationId: registration.id,
          fileKey,
          issuedAt,
        },
      });

      return { updatedRegistration, admissionCard };
    });

    return {
      registration: result.updatedRegistration,
      admissionCard: this.formatAdmissionCard(result.admissionCard),
    };
  }

  async rejectRegistration(id: string, input: RejectRegistrationInput) {
    const registration = await this.prisma.examRegistration.findFirst({
      where: { id, deletedAt: null },
    });
    if (!registration) {
      throw new NotFoundException(`ExamRegistration ${id} not found`);
    }

    if (registration.status === 'cancelled') {
      throw new BadRequestException('Cannot reject a cancelled registration');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.admissionCard.updateMany({
        where: {
          examRegistrationId: registration.id,
          deletedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      return tx.examRegistration.update({
        where: { id: registration.id },
        data: { status: 'rejected' },
      });
    });

    return {
      ...updated,
      reason: input.reason ?? null,
    };
  }

  async getAdmissionCard(user: AuthenticatedUser, registrationId: string) {
    const registration = await this.prisma.examRegistration.findFirst({
      where: { id: registrationId, deletedAt: null },
      include: {
        student: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            programme: { select: { id: true, name: true, code: true } },
          },
        },
        examSchedule: {
          include: {
            examSession: { select: { id: true, name: true } },
            courseOffering: {
              include: {
                course: { select: { id: true, code: true, title: true } },
                semester: { select: { id: true, semesterNumber: true } },
              },
            },
          },
        },
        admissionCards: {
          where: { deletedAt: null, revokedAt: null },
          orderBy: { issuedAt: 'desc' },
        },
      },
    });

    if (!registration) {
      throw new NotFoundException(
        `ExamRegistration ${registrationId} not found`,
      );
    }

    if (!this.isOfficer(user) && registration.student.userId !== user.id) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Cannot access another student admission card',
      });
    }

    if (
      registration.status !== 'approved' ||
      registration.admissionCards.length === 0
    ) {
      throw new NotFoundException(
        `No active admission card found for registration ${registrationId}`,
      );
    }

    const card = this.formatAdmissionCard(registration.admissionCards[0]);

    const seating = await this.prisma.seatingAllocation.findFirst({
      where: {
        examScheduleId: registration.examScheduleId,
        studentId: registration.studentId,
        deletedAt: null,
      },
      include: {
        hall: { select: { id: true, name: true, building: true } },
      },
    });

    return {
      ...card,
      printableSummary: {
        cardNumber: card.cardNumber,
        verificationHash: card.verificationHash,
        issuedAt: card.issuedAt,
        student: {
          id: registration.student.id,
          registrationNo: registration.student.registrationNo,
          fullName: registration.student.user.fullName,
          email: registration.student.user.email,
          programme: registration.student.programme,
        },
        exam: {
          examScheduleId: registration.examSchedule.id,
          sessionName: registration.examSchedule.examSession.name,
          courseCode: registration.examSchedule.courseOffering.course.code,
          courseTitle: registration.examSchedule.courseOffering.course.title,
          startsAt: registration.examSchedule.startsAt,
          endsAt: registration.examSchedule.endsAt,
        },
        seating: seating
          ? {
              hallName: seating.hall.name,
              building: seating.hall.building,
              seatNo: seating.seatNo,
            }
          : null,
      },
    };
  }

  async allocateSeating(user: AuthenticatedUser, input: AllocateSeatingInput) {
    this.assertCanManageSeating(user);

    const schedule = await this.prisma.examSchedule.findFirst({
      where: { id: input.examScheduleId, deletedAt: null },
      select: { id: true },
    });
    if (!schedule) {
      throw new NotFoundException(
        `ExamSchedule ${input.examScheduleId} not found`,
      );
    }

    const [hallAllocations, existingSeating, registrations] = await Promise.all(
      [
        this.prisma.hallAllocation.findMany({
          where: { examScheduleId: input.examScheduleId, deletedAt: null },
          include: { hall: { select: { id: true, name: true, building: true } } },
          orderBy: { createdAt: 'asc' },
        }),
        this.prisma.seatingAllocation.findMany({
          where: { examScheduleId: input.examScheduleId, deletedAt: null },
        }),
        this.prisma.examRegistration.findMany({
          where: {
            examScheduleId: input.examScheduleId,
            deletedAt: null,
            status: {
              in: input.includePending ? ['approved', 'pending'] : ['approved'],
            },
          },
          orderBy: { registeredAt: 'asc' },
        }),
      ],
    );

    if (hallAllocations.length === 0) {
      throw new BadRequestException(
        'No hall allocations found for this exam schedule',
      );
    }

    const alreadySeatedStudents = new Set(
      existingSeating.map((s) => s.studentId),
    );
    const unseatedRegistrations = registrations.filter(
      (r) => !alreadySeatedStudents.has(r.studentId),
    );

    const usedSeatsByHall = new Map<string, Set<string>>();
    for (const s of existingSeating) {
      const set = usedSeatsByHall.get(s.hallId) ?? new Set<string>();
      set.add(s.seatNo);
      usedSeatsByHall.set(s.hallId, set);
    }

    const totalRemainingCapacity = hallAllocations.reduce((sum, ha) => {
      const used = usedSeatsByHall.get(ha.hallId)?.size ?? 0;
      return sum + Math.max(0, ha.allocatedCapacity - used);
    }, 0);

    if (unseatedRegistrations.length > totalRemainingCapacity) {
      throw new BadRequestException({
        code: 'SEATING_CAPACITY_EXCEEDED',
        message: `Required seats (${unseatedRegistrations.length}) exceed remaining allocated capacity (${totalRemainingCapacity})`,
        required: unseatedRegistrations.length,
        available: totalRemainingCapacity,
      });
    }

    const assignments: Array<{
      examScheduleId: string;
      studentId: string;
      hallId: string;
      seatNo: string;
    }> = [];

    let regIndex = 0;
    for (const ha of hallAllocations) {
      if (regIndex >= unseatedRegistrations.length) break;

      const usedSeats = usedSeatsByHall.get(ha.hallId) ?? new Set<string>();
      let seatCounter = 1;

      while (
        usedSeats.size < ha.allocatedCapacity &&
        regIndex < unseatedRegistrations.length
      ) {
        const seatNo = `S-${String(seatCounter).padStart(3, '0')}`;
        seatCounter += 1;
        if (usedSeats.has(seatNo)) {
          continue;
        }
        usedSeats.add(seatNo);
        assignments.push({
          examScheduleId: input.examScheduleId,
          studentId: unseatedRegistrations[regIndex].studentId,
          hallId: ha.hallId,
          seatNo,
        });
        regIndex += 1;
      }
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const rows = [];
      for (const item of assignments) {
        rows.push(
          await tx.seatingAllocation.create({
            data: item,
            include: {
              hall: { select: { id: true, name: true, building: true } },
              student: {
                select: {
                  id: true,
                  registrationNo: true,
                  user: { select: { id: true, fullName: true } },
                },
              },
            },
          }),
        );
      }
      return rows;
    });

    return {
      examScheduleId: input.examScheduleId,
      allocatedCount: created.length,
      allocations: created,
    };
  }

  async listSeating(user: AuthenticatedUser, examScheduleId: string) {
    this.assertCanManageSeating(user);

    const schedule = await this.prisma.examSchedule.findFirst({
      where: { id: examScheduleId, deletedAt: null },
      select: { id: true },
    });
    if (!schedule) {
      throw new NotFoundException(`ExamSchedule ${examScheduleId} not found`);
    }

    const allocations = await this.prisma.seatingAllocation.findMany({
      where: { examScheduleId, deletedAt: null },
      include: {
        hall: { select: { id: true, name: true, building: true, capacity: true } },
        student: {
          select: {
            id: true,
            registrationNo: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: [{ hallId: 'asc' }, { seatNo: 'asc' }],
    });

    return {
      examScheduleId,
      total: allocations.length,
      allocations,
    };
  }
}
