jest.mock(
  '../src/prisma/prisma.service',
  () => ({
    PrismaService: class PrismaService {},
  }),
  { virtual: true },
);

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import { AuthenticatedUser } from '../src/common/decorators/require-permission.decorator';
import {
  createIncidentSchema,
  markAttendanceSchema,
} from '../src/modules/conduct/conduct.schemas';
import { ConductService } from '../src/modules/conduct/conduct.service';

const USER_OFFICER_ID = '11111111-1111-4111-8111-111111111111';
const USER_INVIGILATOR_ID = '22222222-2222-4222-8222-222222222222';
const SCHEDULE_1_ID = '33333333-3333-4333-8333-333333333331';
const SCHEDULE_2_ID = '33333333-3333-4333-8333-333333333332';
const HALL_1_ID = '44444444-4444-4444-8444-444444444441';
const STUDENT_1_ID = '55555555-5555-4555-8555-555555555551';
const STUDENT_2_ID = '55555555-5555-4555-8555-555555555552';

function makeOfficerUser(): AuthenticatedUser {
  return {
    id: USER_OFFICER_ID,
    email: 'officer@nsbm.ac.lk',
    fullName: 'Exam Officer',
    status: 'active',
    mfaEnabled: false,
    mfaRequired: false,
    roles: ['EXAM_OFFICER'],
    permissions: [PERMISSIONS.CONDUCT_RECORD],
    scopes: [],
    sessionId: 'sess-conduct-1',
  };
}

function createMockPrisma() {
  const prisma: Record<string, any> = {
    examSchedule: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findFirst: jest.fn(),
    },
    hall: {
      findFirst: jest.fn(),
    },
    student: {
      findMany: jest.fn(),
    },
    invigilatorAssignment: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    examAttendance: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
    examIncident: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => any) => fn(prisma));
  return prisma;
}

describe('Phase 3 ConductModule', () => {
  describe('Invigilator assignments', () => {
    it('assigns an invigilator when there is no time clash', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        startsAt: new Date('2026-06-01T09:00:00Z'),
        endsAt: new Date('2026-06-01T12:00:00Z'),
        deletedAt: null,
      });
      prisma.user.findFirst.mockResolvedValue({
        id: USER_INVIGILATOR_ID,
        fullName: 'Dr. Perera',
        email: 'perera@nsbm.ac.lk',
        status: 'active',
      });
      prisma.hall.findFirst.mockResolvedValue({
        id: HALL_1_ID,
        name: 'Hall A',
        building: 'Main Block',
      });
      prisma.invigilatorAssignment.findFirst
        .mockResolvedValueOnce(null) // duplicate check
        .mockResolvedValueOnce(null); // time-clash check
      prisma.invigilatorAssignment.create.mockResolvedValue({
        id: 'assign-1',
        examScheduleId: SCHEDULE_1_ID,
        userId: USER_INVIGILATOR_ID,
        hallId: HALL_1_ID,
      });

      const created = await service.assignInvigilator({
        examScheduleId: SCHEDULE_1_ID,
        userId: USER_INVIGILATOR_ID,
        hallId: HALL_1_ID,
      });

      expect(created.id).toBe('assign-1');
      expect(prisma.invigilatorAssignment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            examScheduleId: SCHEDULE_1_ID,
            userId: USER_INVIGILATOR_ID,
            hallId: HALL_1_ID,
          },
        }),
      );
    });

    it('rejects invigilator assignment with ConflictException on time clash', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        startsAt: new Date('2026-06-01T09:00:00Z'),
        endsAt: new Date('2026-06-01T12:00:00Z'),
        deletedAt: null,
      });
      prisma.user.findFirst.mockResolvedValue({
        id: USER_INVIGILATOR_ID,
        fullName: 'Dr. Perera',
        email: 'perera@nsbm.ac.lk',
        status: 'active',
      });
      prisma.hall.findFirst.mockResolvedValue({
        id: HALL_1_ID,
        name: 'Hall A',
        building: 'Main Block',
      });
      prisma.invigilatorAssignment.findFirst
        .mockResolvedValueOnce(null) // not duplicate
        .mockResolvedValueOnce({
          id: 'assign-other',
          examScheduleId: SCHEDULE_2_ID,
          examSchedule: {
            id: SCHEDULE_2_ID,
            startsAt: new Date('2026-06-01T10:00:00Z'),
            endsAt: new Date('2026-06-01T13:00:00Z'),
          },
        });

      await expect(
        service.assignInvigilator({
          examScheduleId: SCHEDULE_1_ID,
          userId: USER_INVIGILATOR_ID,
          hallId: HALL_1_ID,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('lists invigilators for an exam schedule', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        deletedAt: null,
      });
      prisma.invigilatorAssignment.findMany.mockResolvedValue([
        {
          id: 'assign-1',
          examScheduleId: SCHEDULE_1_ID,
          userId: USER_INVIGILATOR_ID,
          hallId: HALL_1_ID,
        },
      ]);

      const result = await service.listInvigilators(SCHEDULE_1_ID);
      expect(result.examScheduleId).toBe(SCHEDULE_1_ID);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('Attendance recording and completion lock', () => {
    it('marks attendance for single and batch payloads when exam is not completed', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);
      const officer = makeOfficerUser();

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        deletedAt: null,
      });
      prisma.student.findMany.mockResolvedValue([
        { id: STUDENT_1_ID },
        { id: STUDENT_2_ID },
      ]);
      prisma.examAttendance.upsert
        .mockResolvedValueOnce({
          id: 'att-1',
          examScheduleId: SCHEDULE_1_ID,
          studentId: STUDENT_1_ID,
          present: true,
        })
        .mockResolvedValueOnce({
          id: 'att-2',
          examScheduleId: SCHEDULE_1_ID,
          studentId: STUDENT_2_ID,
          present: false,
        });

      const result = await service.markAttendance(officer, {
        examScheduleId: SCHEDULE_1_ID,
        records: [
          { studentId: STUDENT_1_ID, present: true },
          { studentId: STUDENT_2_ID, present: false },
        ],
      });

      expect(result.count).toBe(2);
      expect(result.records).toHaveLength(2);
      expect(prisma.examAttendance.upsert).toHaveBeenCalledTimes(2);
    });

    it('locks attendance on completeConduct and rejects subsequent markAttendance with ConflictException', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);
      const officer = makeOfficerUser();

      prisma.examSchedule.findFirst.mockResolvedValueOnce({
        id: SCHEDULE_1_ID,
        status: 'approved',
        deletedAt: null,
      });
      prisma.examSchedule.update.mockResolvedValueOnce({
        id: SCHEDULE_1_ID,
        status: 'completed',
        updatedAt: new Date('2026-06-01T12:05:00Z'),
      });

      const completed = await service.completeConduct(SCHEDULE_1_ID);
      expect(completed.status).toBe('completed');
      expect(completed.locked).toBe(true);

      // Subsequent attendance marking must be rejected
      prisma.examSchedule.findFirst.mockResolvedValueOnce({
        id: SCHEDULE_1_ID,
        status: 'completed',
        deletedAt: null,
      });

      await expect(
        service.markAttendance(officer, {
          examScheduleId: SCHEDULE_1_ID,
          studentId: STUDENT_1_ID,
          present: true,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects completeConduct if already completed', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'completed',
        deletedAt: null,
      });

      await expect(service.completeConduct(SCHEDULE_1_ID)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('Incidents (append-only log)', () => {
    it('creates and lists incidents for an exam schedule', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);
      const officer = makeOfficerUser();

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        deletedAt: null,
      });
      prisma.hall.findFirst.mockResolvedValue({
        id: HALL_1_ID,
        name: 'Hall A',
        building: 'Main Block',
      });
      prisma.examIncident.create.mockResolvedValue({
        id: 'inc-1',
        examScheduleId: SCHEDULE_1_ID,
        hallId: HALL_1_ID,
        description: 'Student arrived 15 minutes late',
        reportedBy: officer.id,
      });

      const created = await service.createIncident(officer, {
        examScheduleId: SCHEDULE_1_ID,
        hallId: HALL_1_ID,
        description: 'Student arrived 15 minutes late',
      });

      expect(created.id).toBe('inc-1');
      expect(created.reportedBy).toBe(officer.id);

      prisma.examIncident.findMany.mockResolvedValue([created]);
      const listed = await service.listIncidents(SCHEDULE_1_ID);
      expect(listed.data).toHaveLength(1);
    });

    it('throws NotFoundException when hall does not exist for incident', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);
      const officer = makeOfficerUser();

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        deletedAt: null,
      });
      prisma.hall.findFirst.mockResolvedValue(null);

      await expect(
        service.createIncident(officer, {
          examScheduleId: SCHEDULE_1_ID,
          hallId: HALL_1_ID,
          description: 'Power outage in hall',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Cancelled / missing schedules & Zod schemas', () => {
    it('rejects cancelled exam schedules with BadRequestException', async () => {
      const prisma = createMockPrisma();
      const service = new ConductService(prisma as any);

      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'cancelled',
        deletedAt: null,
      });

      await expect(service.listAttendance(SCHEDULE_1_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('validates attendance and incident Zod schemas', () => {
      expect(
        markAttendanceSchema.safeParse({
          examScheduleId: SCHEDULE_1_ID,
          studentId: STUDENT_1_ID,
          present: true,
        }).success,
      ).toBe(true);

      expect(
        markAttendanceSchema.safeParse({
          examScheduleId: SCHEDULE_1_ID,
          records: [],
        }).success,
      ).toBe(false);

      expect(
        createIncidentSchema.safeParse({
          examScheduleId: SCHEDULE_1_ID,
          hallId: HALL_1_ID,
          description: '   ',
        }).success,
      ).toBe(false);
    });
  });
});
