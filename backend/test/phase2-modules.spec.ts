jest.mock(
  '../src/prisma/prisma.service',
  () => ({
    PrismaService: class PrismaService {},
  }),
  { virtual: true },
);

import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import { AuthenticatedUser } from '../src/common/decorators/require-permission.decorator';
import { RegistrationService } from '../src/modules/registration/registration.service';

const USER_STUDENT_ID = '11111111-1111-4111-8111-111111111111';
const USER_OTHER_STUDENT_ID = '11111111-1111-4111-8111-111111111112';
const USER_OFFICER_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_ID = '33333333-3333-4333-8333-333333333331';
const STUDENT_2_ID = '33333333-3333-4333-8333-333333333332';
const STUDENT_3_ID = '33333333-3333-4333-8333-333333333333';
const OFFERING_1_ID = '44444444-4444-4444-8444-444444444441';
const OFFERING_2_ID = '44444444-4444-4444-8444-444444444442';
const SCHEDULE_1_ID = '55555555-5555-4555-8555-555555555551';
const SCHEDULE_2_ID = '55555555-5555-4555-8555-555555555552';
const REG_1_ID = '66666666-6666-4666-8666-666666666661';
const HALL_1_ID = '77777777-7777-4777-8777-777777777771';
const HALL_2_ID = '77777777-7777-4777-8777-777777777772';

function makeStudentUser(id = USER_STUDENT_ID): AuthenticatedUser {
  return {
    id,
    email: 'student@nsbm.ac.lk',
    fullName: 'Test Student',
    status: 'active',
    mfaEnabled: false,
    mfaRequired: false,
    roles: ['STUDENT'],
    permissions: [PERMISSIONS.REGISTRATION_CREATE],
    scopes: [],
    sessionId: 'sess-1',
  };
}

function makeOfficerUser(): AuthenticatedUser {
  return {
    id: USER_OFFICER_ID,
    email: 'officer@nsbm.ac.lk',
    fullName: 'Exam Officer',
    status: 'active',
    mfaEnabled: false,
    mfaRequired: false,
    roles: ['EXAM_OFFICER'],
    permissions: [
      PERMISSIONS.REGISTRATION_APPROVE,
      PERMISSIONS.HALL_ALLOCATE,
    ],
    scopes: [],
    sessionId: 'sess-2',
  };
}

function createMockPrisma() {
  const prisma: Record<string, any> = {
    systemSetting: {
      findFirst: jest.fn(),
    },
    student: {
      findFirst: jest.fn(),
    },
    studentEnrollment: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    examSchedule: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    examRegistration: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    admissionCard: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    hallAllocation: {
      findMany: jest.fn(),
    },
    seatingAllocation: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => any) => fn(prisma));
  return prisma;
}

describe('Phase 2 Registration, Admission Cards & Seating', () => {
  describe('Eligibility blocking', () => {
    it('blocks exams when attendance is below system_settings minimum_percent and categorizes eligible/ineligible/registered', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);
      const studentUser = makeStudentUser();

      prisma.student.findFirst.mockResolvedValue({
        id: STUDENT_ID,
        userId: USER_STUDENT_ID,
        registrationNo: 'NSBM-2026-001',
        status: 'active',
        user: { id: USER_STUDENT_ID, email: 'student@nsbm.ac.lk', fullName: 'Test Student' },
        programme: { id: 'prog-1', name: 'BSc CS', code: 'CS' },
      });
      prisma.systemSetting.findFirst.mockResolvedValue({
        key: 'attendance.minimum_percent',
        value: 80,
      });
      prisma.studentEnrollment.findMany.mockResolvedValue([
        {
          id: 'enr-1',
          studentId: STUDENT_ID,
          courseOfferingId: OFFERING_1_ID,
          status: 'enrolled',
          attendanceRecords: [
            { present: true },
            { present: true },
            { present: false },
            { present: false },
          ], // 50% < 80%
        },
        {
          id: 'enr-2',
          studentId: STUDENT_ID,
          courseOfferingId: OFFERING_2_ID,
          status: 'enrolled',
          attendanceRecords: [
            { present: true },
            { present: true },
            { present: true },
            { present: true },
          ], // 100% >= 80%
        },
      ]);
      prisma.examSchedule.findMany.mockResolvedValue([
        {
          id: SCHEDULE_1_ID,
          courseOfferingId: OFFERING_1_ID,
          status: 'approved',
          startsAt: new Date('2027-02-01T09:00:00Z'),
          endsAt: new Date('2027-02-01T12:00:00Z'),
          examSession: { id: 'es-1', name: 'Feb 2027', status: 'open' },
          courseOffering: {
            course: { id: 'c-1', code: 'CS101', title: 'Intro CS', credits: 3 },
            semester: { id: 'sem-1', semesterNumber: 1 },
          },
        },
        {
          id: SCHEDULE_2_ID,
          courseOfferingId: OFFERING_2_ID,
          status: 'scheduled',
          startsAt: new Date('2027-02-02T09:00:00Z'),
          endsAt: new Date('2027-02-02T12:00:00Z'),
          examSession: { id: 'es-1', name: 'Feb 2027', status: 'open' },
          courseOffering: {
            course: { id: 'c-2', code: 'CS102', title: 'Data Structures', credits: 3 },
            semester: { id: 'sem-1', semesterNumber: 1 },
          },
        },
      ]);
      prisma.examRegistration.findMany.mockResolvedValue([]);

      const result = await service.getEligibility(studentUser, {});

      expect(result.minimumAttendancePercent).toBe(80);
      expect(result.eligible).toHaveLength(1);
      expect(result.eligible[0].examScheduleId).toBe(SCHEDULE_2_ID);
      expect(result.ineligible).toHaveLength(1);
      expect(result.ineligible[0].examScheduleId).toBe(SCHEDULE_1_ID);
      expect(result.ineligible[0].reasons).toEqual([
        'Attendance 50% is below minimum required 80%',
      ]);
      expect(result.registered).toHaveLength(0);
    });

    it('prevents a student from querying another student eligibility', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);
      const studentUser = makeStudentUser(USER_STUDENT_ID);

      prisma.student.findFirst.mockResolvedValue({
        id: STUDENT_2_ID,
        userId: USER_OTHER_STUDENT_ID,
        status: 'active',
      });

      await expect(
        service.getEligibility(studentUser, { studentId: STUDENT_2_ID }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Idempotent registration', () => {
    it('returns existing non-cancelled registration without creating a duplicate', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);
      const studentUser = makeStudentUser();

      prisma.student.findFirst.mockResolvedValue({
        id: STUDENT_ID,
        userId: USER_STUDENT_ID,
        status: 'active',
      });
      const existingReg = {
        id: REG_1_ID,
        examScheduleId: SCHEDULE_1_ID,
        studentId: STUDENT_ID,
        status: 'pending',
      };
      prisma.examRegistration.findFirst.mockResolvedValue(existingReg);

      const res = await service.createRegistration(studentUser, {
        examScheduleId: SCHEDULE_1_ID,
      });

      expect(res.id).toBe(REG_1_ID);
      expect((res as any).idempotent).toBe(true);
      expect(prisma.examRegistration.create).not.toHaveBeenCalled();
    });

    it('blocks registration server-side when attendance is below default 75%', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);
      const studentUser = makeStudentUser();

      prisma.student.findFirst.mockResolvedValue({
        id: STUDENT_ID,
        userId: USER_STUDENT_ID,
        status: 'active',
      });
      prisma.examRegistration.findFirst.mockResolvedValue(null);
      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        courseOfferingId: OFFERING_1_ID,
      });
      prisma.systemSetting.findFirst.mockResolvedValue(null); // defaults to 75%
      prisma.studentEnrollment.findFirst.mockResolvedValue({
        id: 'enr-1',
        status: 'enrolled',
        attendanceRecords: [
          { present: true },
          { present: false },
          { present: false },
          { present: false },
        ], // 25% < 75%
      });

      await expect(
        service.createRegistration(studentUser, {
          examScheduleId: SCHEDULE_1_ID,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.examRegistration.create).not.toHaveBeenCalled();
    });

    it('creates pending registration when eligible', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);
      const studentUser = makeStudentUser();

      prisma.student.findFirst.mockResolvedValue({
        id: STUDENT_ID,
        userId: USER_STUDENT_ID,
        status: 'active',
      });
      prisma.examRegistration.findFirst.mockResolvedValue(null);
      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_1_ID,
        status: 'approved',
        courseOfferingId: OFFERING_1_ID,
      });
      prisma.systemSetting.findFirst.mockResolvedValue(null);
      prisma.studentEnrollment.findFirst.mockResolvedValue({
        id: 'enr-1',
        status: 'enrolled',
        attendanceRecords: [
          { present: true },
          { present: true },
          { present: true },
          { present: false },
        ], // 75% >= 75%
      });
      prisma.examRegistration.create.mockResolvedValue({
        id: REG_1_ID,
        examScheduleId: SCHEDULE_1_ID,
        studentId: STUDENT_ID,
        status: 'pending',
      });

      const created = await service.createRegistration(studentUser, {
        examScheduleId: SCHEDULE_1_ID,
      });

      expect(created.id).toBe(REG_1_ID);
      expect(created.status).toBe('pending');
      expect(prisma.examRegistration.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('Approval and Admission Card', () => {
    it('approves registration and auto-generates AdmissionCard with cardNumber and verificationHash', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);

      prisma.examRegistration.findFirst.mockResolvedValue({
        id: REG_1_ID,
        examScheduleId: SCHEDULE_1_ID,
        studentId: STUDENT_ID,
        status: 'pending',
        admissionCards: [],
      });
      prisma.examRegistration.update.mockResolvedValue({
        id: REG_1_ID,
        examScheduleId: SCHEDULE_1_ID,
        studentId: STUDENT_ID,
        status: 'approved',
      });
      prisma.admissionCard.create.mockImplementation(async ({ data }: { data: Record<string, any> }) => ({
        id: 'card-1',
        ...data,
        revokedAt: null,
      }));

      const res = await service.approveRegistration(REG_1_ID);

      expect(res.registration.status).toBe('approved');
      expect(res.admissionCard.cardNumber).toMatch(/^AC-/);
      expect(res.admissionCard.verificationHash).toMatch(/^[a-f0-9]{64}$/);
      expect(prisma.admissionCard.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('Seating capacity enforcement', () => {
    it('assigns seats across HallAllocations without exceeding allocatedCapacity', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);
      const officer = makeOfficerUser();

      prisma.examSchedule.findFirst.mockResolvedValue({ id: SCHEDULE_1_ID });
      prisma.hallAllocation.findMany.mockResolvedValue([
        {
          id: 'ha-1',
          examScheduleId: SCHEDULE_1_ID,
          hallId: HALL_1_ID,
          allocatedCapacity: 2,
          hall: { id: HALL_1_ID, name: 'Hall A', building: 'Main' },
        },
        {
          id: 'ha-2',
          examScheduleId: SCHEDULE_1_ID,
          hallId: HALL_2_ID,
          allocatedCapacity: 2,
          hall: { id: HALL_2_ID, name: 'Hall B', building: 'East' },
        },
      ]);
      prisma.seatingAllocation.findMany.mockResolvedValue([]);
      prisma.examRegistration.findMany.mockResolvedValue([
        { id: 'r1', studentId: STUDENT_ID, status: 'approved' },
        { id: 'r2', studentId: STUDENT_2_ID, status: 'approved' },
        { id: 'r3', studentId: STUDENT_3_ID, status: 'approved' },
      ]);
      let seq = 1;
      prisma.seatingAllocation.create.mockImplementation(async ({ data }: { data: Record<string, any> }) => ({
        id: `seat-${seq++}`,
        ...data,
      }));

      const res = await service.allocateSeating(officer, {
        examScheduleId: SCHEDULE_1_ID,
        includePending: false,
      });

      expect(res.allocatedCount).toBe(3);
      expect(res.allocations.map((a: any) => [a.hallId, a.seatNo])).toEqual([
        [HALL_1_ID, 'S-001'],
        [HALL_1_ID, 'S-002'],
        [HALL_2_ID, 'S-001'],
      ]);
    });

    it('rejects allocation when approved students exceed remaining allocated capacity', async () => {
      const prisma = createMockPrisma();
      const service = new RegistrationService(prisma as any);
      const officer = makeOfficerUser();

      prisma.examSchedule.findFirst.mockResolvedValue({ id: SCHEDULE_1_ID });
      prisma.hallAllocation.findMany.mockResolvedValue([
        {
          id: 'ha-1',
          examScheduleId: SCHEDULE_1_ID,
          hallId: HALL_1_ID,
          allocatedCapacity: 2,
          hall: { id: HALL_1_ID, name: 'Hall A', building: 'Main' },
        },
      ]);
      prisma.seatingAllocation.findMany.mockResolvedValue([
        { id: 'existing-1', studentId: STUDENT_ID, hallId: HALL_1_ID, seatNo: 'S-001' },
      ]);
      prisma.examRegistration.findMany.mockResolvedValue([
        { id: 'r1', studentId: STUDENT_ID, status: 'approved' },
        { id: 'r2', studentId: STUDENT_2_ID, status: 'approved' },
        { id: 'r3', studentId: STUDENT_3_ID, status: 'approved' },
      ]);

      await expect(
        service.allocateSeating(officer, {
          examScheduleId: SCHEDULE_1_ID,
          includePending: false,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.seatingAllocation.create).not.toHaveBeenCalled();
    });
  });
});
