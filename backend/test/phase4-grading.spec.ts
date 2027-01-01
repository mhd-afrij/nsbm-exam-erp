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
  calculateGpaSchema,
  createCorrectionSchema,
  saveGradeSheetRowsSchema,
} from '../src/modules/grading/grading.schemas';
import { GradingService } from '../src/modules/grading/grading.service';

const LECTURER_ID = '11111111-1111-4111-8111-111111111111';
const HOD_ID = '22222222-2222-4222-8222-222222222222';
const HOE_ID = '33333333-3333-4333-8333-333333333333';
const OFFERING_1_ID = '44444444-4444-4444-8444-444444444441';
const OFFERING_2_ID = '44444444-4444-4444-8444-444444444442';
const OFFERING_3_ID = '44444444-4444-4444-8444-444444444443';
const SESSION_1_ID = '55555555-5555-4555-8555-555555555551';
const SEMESTER_1_ID = '66666666-6666-4666-8666-666666666661';
const SEMESTER_2_ID = '66666666-6666-4666-8666-666666666662';
const STUDENT_1_ID = '77777777-7777-4777-8777-777777777771';
const STUDENT_2_ID = '77777777-7777-4777-8777-777777777772';
const SCALE_1_ID = '88888888-8888-4888-8888-888888888881';
const SHEET_1_ID = '99999999-9999-4999-8999-999999999991';
const SHEET_2_ID = '99999999-9999-4999-8999-999999999992';

function makeUser(id: string, roles: string[], permissions: string[]): AuthenticatedUser {
  return {
    id,
    email: `${roles[0].toLowerCase()}@nsbm.ac.lk`,
    fullName: roles[0],
    status: 'active',
    mfaEnabled: false,
    mfaRequired: false,
    roles,
    permissions,
    scopes: [],
    sessionId: `sess-${id}`,
  };
}

const ACTIVE_SCALE = {
  id: SCALE_1_ID,
  name: 'NSBM Standard Scale',
  versionNo: 1,
  entries: [
    { gradeLetter: 'A+', minMark: 85, maxMark: 100, gradePoints: 4.0 },
    { gradeLetter: 'A', minMark: 75, maxMark: 84.99, gradePoints: 3.7 },
    { gradeLetter: 'B+', minMark: 65, maxMark: 74.99, gradePoints: 3.3 },
    { gradeLetter: 'B', minMark: 55, maxMark: 64.99, gradePoints: 3.0 },
    { gradeLetter: 'C', minMark: 45, maxMark: 54.99, gradePoints: 2.0 },
    { gradeLetter: 'F', minMark: 0, maxMark: 44.99, gradePoints: 0.0 },
  ],
};

function createMockPrisma() {
  const prisma: Record<string, any> = {
    courseOffering: {
      findFirst: jest.fn(),
    },
    examSession: {
      findFirst: jest.fn(),
    },
    student: {
      findFirst: jest.fn(),
    },
    semester: {
      findFirst: jest.fn(),
    },
    studentEnrollment: {
      findMany: jest.fn(),
    },
    gradeScale: {
      findFirst: jest.fn(),
    },
    gradeSheet: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    gradeSheetRow: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
    },
    gradeVerification: {
      create: jest.fn(),
    },
    gradeApproval: {
      create: jest.fn(),
    },
    gradeCorrection: {
      create: jest.fn(),
    },
    gpaCalculation: {
      create: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => any) => fn(prisma));
  return prisma;
}

describe('Phase 4 GradingModule', () => {
  describe('Grade scale lookup & draft marks entry', () => {
    it('auto-resolves gradeLetter and gradePoints from active GradeScale when saving draft rows', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        courseOfferingId: OFFERING_1_ID,
        status: 'draft',
      });
      prisma.studentEnrollment.findMany.mockResolvedValue([
        { studentId: STUDENT_1_ID },
        { studentId: STUDENT_2_ID },
      ]);
      prisma.gradeScale.findFirst.mockResolvedValue(ACTIVE_SCALE);
      prisma.gradeSheetRow.upsert.mockImplementation(({ create }: any) =>
        Promise.resolve({ id: `row-${create.studentId}`, ...create }),
      );

      const result = await service.saveRows(SHEET_1_ID, {
        rows: [
          { studentId: STUDENT_1_ID, rawMark: 88 },
          { studentId: STUDENT_2_ID, rawMark: 68 },
        ],
      });

      expect(result.scaleId).toBe(SCALE_1_ID);
      expect(result.rows).toHaveLength(2);
      expect(result.rows[0]).toMatchObject({
        studentId: STUDENT_1_ID,
        rawMark: 88,
        gradeLetter: 'A+',
        gradePoints: 4.0,
      });
      expect(result.rows[1]).toMatchObject({
        studentId: STUDENT_2_ID,
        rawMark: 68,
        gradeLetter: 'B+',
        gradePoints: 3.3,
      });
    });

    it('rejects saving rows for students not enrolled in the course offering', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        courseOfferingId: OFFERING_1_ID,
        status: 'draft',
      });
      prisma.studentEnrollment.findMany.mockResolvedValue([
        { studentId: STUDENT_1_ID },
      ]);

      await expect(
        service.saveRows(SHEET_1_ID, {
          rows: [
            { studentId: STUDENT_1_ID, rawMark: 80 },
            { studentId: STUDENT_2_ID, rawMark: 70 },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects saving rows when no grade scale entry matches the rawMark', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        courseOfferingId: OFFERING_1_ID,
        status: 'draft',
      });
      prisma.studentEnrollment.findMany.mockResolvedValue([
        { studentId: STUDENT_1_ID },
      ]);
      prisma.gradeScale.findFirst.mockResolvedValue({
        id: SCALE_1_ID,
        name: 'Partial Scale',
        entries: [{ gradeLetter: 'A', minMark: 75, maxMark: 100, gradePoints: 4.0 }],
      });

      await expect(
        service.saveRows(SHEET_1_ID, {
          studentId: STUDENT_1_ID,
          rawMark: 50,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Submit lock & verification workflow', () => {
    it('locks sheet from lecturer edits after submit', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.gradeSheet.findFirst.mockResolvedValueOnce({
        id: SHEET_1_ID,
        status: 'draft',
        rows: [{ id: 'row-1' }],
      });
      prisma.gradeSheet.update.mockResolvedValue({
        id: SHEET_1_ID,
        status: 'submitted',
      });

      const submitted = await service.submitSheet(SHEET_1_ID);
      expect(submitted.status).toBe('submitted');

      prisma.gradeSheet.findFirst.mockResolvedValueOnce({
        id: SHEET_1_ID,
        courseOfferingId: OFFERING_1_ID,
        status: 'submitted',
      });

      await expect(
        service.saveRows(SHEET_1_ID, {
          studentId: STUDENT_1_ID,
          rawMark: 90,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects submitting an empty draft grade sheet', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        status: 'draft',
        rows: [],
      });

      await expect(service.submitSheet(SHEET_1_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('creates GradeVerification and transitions submitted -> verified', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);
      const hod = makeUser(HOD_ID, ['HOD'], [PERMISSIONS.GRADE_VERIFY]);

      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        status: 'submitted',
      });
      prisma.gradeVerification.create.mockResolvedValue({
        id: 'ver-1',
        gradeSheetId: SHEET_1_ID,
        verifierId: HOD_ID,
        decision: 'verified',
        comment: 'Checked all scripts',
      });
      prisma.gradeSheet.update.mockResolvedValue({
        id: SHEET_1_ID,
        status: 'verified',
      });

      const result = await service.verifySheet(SHEET_1_ID, hod, {
        decision: 'verified',
        comment: 'Checked all scripts',
      });

      expect(result.sheet.status).toBe('verified');
      expect(result.verification.verifierId).toBe(HOD_ID);
    });
  });

  describe('HoE approval lock', () => {
    it('creates GradeApproval and permanently locks verified sheet', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);
      const hoe = makeUser(HOE_ID, ['HOE'], [PERMISSIONS.GRADE_APPROVE]);

      prisma.gradeSheet.findFirst.mockResolvedValueOnce({
        id: SHEET_1_ID,
        status: 'verified',
      });
      prisma.gradeApproval.create.mockResolvedValue({
        id: 'app-1',
        gradeSheetId: SHEET_1_ID,
        approverId: HOE_ID,
        decision: 'approved',
        comment: 'Approved by HoE',
      });
      prisma.gradeSheet.update.mockResolvedValue({
        id: SHEET_1_ID,
        status: 'locked',
        lockedAt: new Date('2027-01-01T10:00:00Z'),
      });

      const result = await service.approveSheet(SHEET_1_ID, hoe, {
        decision: 'approved',
        comment: 'Approved by HoE',
      });

      expect(result.sheet.status).toBe('locked');
      expect(result.sheet.lockedAt).toBeInstanceOf(Date);
      expect(result.approval.approverId).toBe(HOE_ID);

      // Locked sheet rejects further edits, submits, verifications, or approvals
      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        courseOfferingId: OFFERING_1_ID,
        status: 'locked',
      });
      await expect(
        service.saveRows(SHEET_1_ID, { studentId: STUDENT_1_ID, rawMark: 95 }),
      ).rejects.toThrow(ConflictException);
      await expect(
        service.approveSheet(SHEET_1_ID, hoe, { decision: 'approved' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('Versioned post-lock corrections', () => {
    it('creates a new GradeSheet version with cloned + corrected rows and GradeCorrection audit record', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);
      const hoe = makeUser(HOE_ID, ['HOE'], [PERMISSIONS.GRADE_CORRECT]);

      prisma.gradeSheet.findFirst
        .mockResolvedValueOnce({
          id: SHEET_1_ID,
          courseOfferingId: OFFERING_1_ID,
          versionNo: 1,
          status: 'locked',
          rows: [
            {
              studentId: STUDENT_1_ID,
              rawMark: 68,
              gradeLetter: 'B+',
              gradePoints: 3.3,
              scaleId: SCALE_1_ID,
            },
            {
              studentId: STUDENT_2_ID,
              rawMark: 50,
              gradeLetter: 'C',
              gradePoints: 2.0,
              scaleId: SCALE_1_ID,
            },
          ],
        })
        .mockResolvedValueOnce({ versionNo: 1 }); // latestVersion lookup inside $transaction

      prisma.gradeScale.findFirst.mockResolvedValue(ACTIVE_SCALE);
      prisma.gradeSheet.create.mockResolvedValue({
        id: SHEET_2_ID,
        courseOfferingId: OFFERING_1_ID,
        versionNo: 2,
        status: 'locked',
        lockedAt: new Date(),
        createdBy: HOE_ID,
      });
      prisma.gradeSheetRow.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: `row-v2-${data.studentId}`, ...data }),
      );
      prisma.gradeCorrection.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'corr-1', ...data }),
      );

      const result = await service.createCorrection(SHEET_1_ID, hoe, {
        reason: 'Recounted Q3 marks after HoE review',
        requestedBy: LECTURER_ID,
        rows: [{ studentId: STUDENT_1_ID, rawMark: 86 }],
      });

      expect(result.gradeSheet.versionNo).toBe(2);
      expect(result.gradeSheet.status).toBe('locked');
      expect(result.correction).toMatchObject({
        gradeSheetId: SHEET_2_ID,
        fromVersionNo: 1,
        toVersionNo: 2,
        reason: 'Recounted Q3 marks after HoE review',
        requestedBy: LECTURER_ID,
        approvedBy: HOE_ID,
      });

      // Student 1 updated to A+ (4.0), Student 2 preserved at C (2.0)
      const s1Row = result.rows.find((r) => r.studentId === STUDENT_1_ID);
      const s2Row = result.rows.find((r) => r.studentId === STUDENT_2_ID);
      expect(s1Row).toMatchObject({
        rawMark: 86,
        gradeLetter: 'A+',
        gradePoints: 4.0,
      });
      expect(s2Row).toMatchObject({
        rawMark: 50,
        gradeLetter: 'C',
        gradePoints: 2.0,
      });
    });

    it('rejects post-lock correction on a draft sheet', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);
      const hoe = makeUser(HOE_ID, ['HOE'], [PERMISSIONS.GRADE_CORRECT]);

      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        status: 'draft',
        rows: [],
      });

      await expect(
        service.createCorrection(SHEET_1_ID, hoe, {
          reason: 'Should fail on draft',
          studentId: STUDENT_1_ID,
          rawMark: 80,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('GPA and CGPA calculation', () => {
    it('calculates semester GPA and cumulative CGPA using latest locked version per course offering', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.student.findFirst.mockResolvedValue({ id: STUDENT_1_ID });
      prisma.semester.findFirst.mockResolvedValue({ id: SEMESTER_2_ID });
      prisma.gradeScale.findFirst.mockResolvedValue(ACTIVE_SCALE);

      // Ordered by gradeSheet.versionNo desc:
      // - OFFERING_1 (Sem 1, 3 credits): v2 (4.0) supersedes v1 (3.3)
      // - OFFERING_2 (Sem 2, 4 credits): v1 (3.0)
      // - OFFERING_3 (Sem 2, 2 credits): v1 (3.7)
      // Sem 2 GPA = (4*3.0 + 2*3.7) / (4 + 2) = 19.4 / 6 = 3.23
      // Cumulative CGPA = (3*4.0 + 4*3.0 + 2*3.7) / (3 + 4 + 2) = 31.4 / 9 = 3.49
      prisma.gradeSheetRow.findMany.mockResolvedValue([
        {
          gradePoints: 4.0,
          gradeSheet: {
            id: SHEET_2_ID,
            courseOfferingId: OFFERING_1_ID,
            versionNo: 2,
            courseOffering: {
              id: OFFERING_1_ID,
              semesterId: SEMESTER_1_ID,
              course: { id: 'c1', code: 'CS101', credits: 3 },
            },
          },
        },
        {
          gradePoints: 3.3,
          gradeSheet: {
            id: SHEET_1_ID,
            courseOfferingId: OFFERING_1_ID,
            versionNo: 1,
            courseOffering: {
              id: OFFERING_1_ID,
              semesterId: SEMESTER_1_ID,
              course: { id: 'c1', code: 'CS101', credits: 3 },
            },
          },
        },
        {
          gradePoints: 3.0,
          gradeSheet: {
            id: 'sheet-o2',
            courseOfferingId: OFFERING_2_ID,
            versionNo: 1,
            courseOffering: {
              id: OFFERING_2_ID,
              semesterId: SEMESTER_2_ID,
              course: { id: 'c2', code: 'CS201', credits: 4 },
            },
          },
        },
        {
          gradePoints: 3.7,
          gradeSheet: {
            id: 'sheet-o3',
            courseOfferingId: OFFERING_3_ID,
            versionNo: 1,
            courseOffering: {
              id: OFFERING_3_ID,
              semesterId: SEMESTER_2_ID,
              course: { id: 'c3', code: 'CS202', credits: 2 },
            },
          },
        },
      ]);

      prisma.gpaCalculation.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'gpa-1', ...data }),
      );

      const calc = await service.calculateGpa({
        studentId: STUDENT_1_ID,
        semesterId: SEMESTER_2_ID,
      });

      expect(calc.gpa).toBe(3.23);
      expect(calc.cgpa).toBe(3.49);
      expect(calc.totalCredits).toBe(9);
      expect(calc.totalGradePoints).toBe(31.4);
      expect(calc.semesterCredits).toBe(6);
      expect(calc.coursesCount).toBe(3);
    });

    it('throws NotFoundException when student or semester does not exist', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.student.findFirst.mockResolvedValue(null);
      prisma.semester.findFirst.mockResolvedValue({ id: SEMESTER_1_ID });

      await expect(
        service.calculateGpa({
          studentId: STUDENT_1_ID,
          semesterId: SEMESTER_1_ID,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Listing, retrieval, and Zod schemas', () => {
    it('lists grade sheets filtered by courseOfferingId, examSessionId, and status with pagination', async () => {
      const prisma = createMockPrisma();
      const service = new GradingService(prisma as any);

      prisma.gradeSheet.findMany.mockResolvedValue([{ id: SHEET_1_ID, status: 'draft' }]);
      prisma.gradeSheet.count.mockResolvedValue(1);

      const res = await service.listSheets({
        page: 1,
        pageSize: 25,
        courseOfferingId: OFFERING_1_ID,
        examSessionId: SESSION_1_ID,
        status: 'draft',
      });

      expect(res.data).toHaveLength(1);
      expect(res.meta).toEqual({
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
      });
      expect(prisma.gradeSheet.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            courseOfferingId: OFFERING_1_ID,
            status: 'draft',
            courseOffering: {
              examSchedules: {
                some: { examSessionId: SESSION_1_ID, deletedAt: null },
              },
            },
          },
        }),
      );
    });

    it('validates Zod schemas for marks, corrections, and GPA calculation', () => {
      expect(() =>
        saveGradeSheetRowsSchema.parse({
          studentId: STUDENT_1_ID,
          rawMark: 105,
        }),
      ).toThrow();

      expect(() =>
        createCorrectionSchema.parse({
          reason: 'ok',
          studentId: STUDENT_1_ID,
          rawMark: 80,
        }),
      ).toThrow();

      const validGpa = calculateGpaSchema.parse({
        studentId: STUDENT_1_ID,
        semesterId: SEMESTER_1_ID,
      });
      expect(validGpa.studentId).toBe(STUDENT_1_ID);
    });
  });
});
