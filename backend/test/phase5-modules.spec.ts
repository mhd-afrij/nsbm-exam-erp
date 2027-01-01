jest.mock(
  '../src/prisma/prisma.service',
  () => ({
    PrismaService: class PrismaService {},
  }),
  { virtual: true },
);

import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import { AuthenticatedUser } from '../src/common/decorators/require-permission.decorator';
import {
  MAX_APPEAL_ATTACHMENT_BYTES,
  createAppealSchema,
  decideAppealSchema,
} from '../src/modules/appeals/appeals.schemas';
import { AppealsService } from '../src/modules/appeals/appeals.service';
import { DocumentsService } from '../src/modules/documents/documents.service';
import { ResultsService } from '../src/modules/results/results.service';

const HOE_USER_ID = '11111111-1111-4111-8111-111111111111';
const OFFICER_USER_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_USER_1_ID = '33333333-3333-4333-8333-333333333331';
const STUDENT_USER_2_ID = '33333333-3333-4333-8333-333333333332';
const STUDENT_1_ID = '44444444-4444-4444-8444-444444444441';
const STUDENT_2_ID = '44444444-4444-4444-8444-444444444442';
const SESSION_1_ID = '55555555-5555-4555-8555-555555555551';
const SEMESTER_1_ID = '66666666-6666-4666-8666-666666666661';
const OFFERING_1_ID = '77777777-7777-4777-8777-777777777771';
const OFFERING_2_ID = '77777777-7777-4777-8777-777777777772';
const SHEET_1_ID = '88888888-8888-4888-8888-888888888881';
const SHEET_2_ID = '88888888-8888-4888-8888-888888888882';
const SCALE_1_ID = '99999999-9999-4999-8999-999999999991';
const RESULT_1_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const APPEAL_1_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const TRANSCRIPT_REQ_1_ID = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';

function makeUser(
  id: string,
  roles: string[],
  permissions: string[],
): AuthenticatedUser {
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
    examSession: { findFirst: jest.fn() },
    examSchedule: { findMany: jest.fn() },
    gradeSheet: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    gradeSheetRow: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    gradeCorrection: { create: jest.fn() },
    gradeScale: { findFirst: jest.fn() },
    gpaCalculation: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    resultPublication: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    result: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
    },
    student: { findFirst: jest.fn() },
    resultAppeal: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    appealAssignment: { upsert: jest.fn() },
    appealInfoRequest: { create: jest.fn() },
    appealDecision: { create: jest.fn() },
    transcriptRequest: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    transcript: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => any) => fn(prisma));
  return prisma;
}

describe('Phase 5 Results, Appeals & Documents Modules', () => {
  describe('ResultsModule', () => {
    it('checklist passes when grade sheets are approved/locked and GPA is calculated', async () => {
      const prisma = createMockPrisma();
      const service = new ResultsService(prisma as any);

      prisma.examSession.findFirst.mockResolvedValue({
        id: SESSION_1_ID,
        name: '2026 Sem 1 Finals',
        status: 'closed',
      });
      prisma.examSchedule.findMany.mockResolvedValue([
        {
          courseOfferingId: OFFERING_1_ID,
          courseOffering: {
            id: OFFERING_1_ID,
            semesterId: SEMESTER_1_ID,
            course: { id: 'c1', code: 'CS101', title: 'Intro CS', credits: 3 },
          },
        },
      ]);
      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        versionNo: 1,
        status: 'locked',
        rows: [
          { studentId: STUDENT_1_ID, gradeLetter: 'A', gradePoints: 3.7 },
          { studentId: STUDENT_2_ID, gradeLetter: 'B+', gradePoints: 3.3 },
        ],
      });
      prisma.gpaCalculation.findMany.mockResolvedValue([
        { studentId: STUDENT_1_ID, semesterId: SEMESTER_1_ID },
        { studentId: STUDENT_2_ID, semesterId: SEMESTER_1_ID },
      ]);

      const checklist = await service.getChecklist(SESSION_1_ID);

      expect(checklist.passed).toBe(true);
      expect(checklist.summary.totalCourseOfferings).toBe(1);
      expect(checklist.summary.approvedOrLockedCount).toBe(1);
      expect(checklist.summary.gpaCalculatedCount).toBe(2);
    });

    it('blocks publishResults when checklist fails (unapproved sheet or missing GPA)', async () => {
      const prisma = createMockPrisma();
      const service = new ResultsService(prisma as any);
      const hoe = makeUser(HOE_USER_ID, ['HEAD_OF_EXAMINATIONS'], [
        PERMISSIONS.RESULT_PUBLISH,
      ]);

      prisma.examSession.findFirst.mockResolvedValue({
        id: SESSION_1_ID,
        name: '2026 Sem 1 Finals',
        status: 'closed',
      });
      prisma.examSchedule.findMany.mockResolvedValue([
        {
          courseOfferingId: OFFERING_1_ID,
          courseOffering: {
            id: OFFERING_1_ID,
            semesterId: SEMESTER_1_ID,
            course: { id: 'c1', code: 'CS101', title: 'Intro CS', credits: 3 },
          },
        },
      ]);
      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        versionNo: 1,
        status: 'submitted',
        rows: [{ studentId: STUDENT_1_ID, gradeLetter: 'A', gradePoints: 3.7 }],
      });

      await expect(
        service.publishResults(hoe, { examSessionId: SESSION_1_ID }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.resultPublication.create).not.toHaveBeenCalled();
    });

    it('publishes results and materializes Result rows when checklist passes', async () => {
      const prisma = createMockPrisma();
      const service = new ResultsService(prisma as any);
      const hoe = makeUser(HOE_USER_ID, ['HEAD_OF_EXAMINATIONS'], [
        PERMISSIONS.RESULT_PUBLISH,
      ]);

      prisma.examSession.findFirst.mockResolvedValue({
        id: SESSION_1_ID,
        name: '2026 Sem 1 Finals',
        status: 'closed',
      });
      prisma.examSchedule.findMany.mockResolvedValue([
        {
          courseOfferingId: OFFERING_1_ID,
          courseOffering: {
            id: OFFERING_1_ID,
            semesterId: SEMESTER_1_ID,
            course: { id: 'c1', code: 'CS101', title: 'Intro CS', credits: 3 },
          },
        },
      ]);
      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        versionNo: 1,
        status: 'locked',
        rows: [{ studentId: STUDENT_1_ID, gradeLetter: 'A', gradePoints: 3.7 }],
      });
      prisma.gpaCalculation.findMany.mockResolvedValue([
        { studentId: STUDENT_1_ID, semesterId: SEMESTER_1_ID },
      ]);
      prisma.resultPublication.create.mockResolvedValue({
        id: 'pub-1',
        semesterId: SEMESTER_1_ID,
        publishedBy: HOE_USER_ID,
        publishedAt: new Date('2026-06-01T10:00:00Z'),
        checklistItems: [],
      });
      prisma.result.upsert.mockResolvedValue({
        id: RESULT_1_ID,
        studentId: STUDENT_1_ID,
        courseOfferingId: OFFERING_1_ID,
        gradeSheetId: SHEET_1_ID,
        gradeLetter: 'A',
        gradePoints: 3.7,
        credits: 3,
      });

      const published = await service.publishResults(hoe, {
        examSessionId: SESSION_1_ID,
      });

      expect(published.publishedCount).toBe(1);
      expect(prisma.resultPublication.create).toHaveBeenCalledTimes(1);
      expect(prisma.result.upsert).toHaveBeenCalledTimes(1);
    });

    it('getMyResults returns student published results and GPA/CGPA summary', async () => {
      const prisma = createMockPrisma();
      const service = new ResultsService(prisma as any);
      const studentUser = makeUser(STUDENT_USER_1_ID, ['STUDENT'], []);

      prisma.student.findFirst.mockResolvedValue({
        id: STUDENT_1_ID,
        registrationNo: 'NSBM/2026/001',
        currentYear: 1,
        status: 'active',
      });
      prisma.result.findMany.mockResolvedValue([
        {
          id: RESULT_1_ID,
          gradeLetter: 'A',
          gradePoints: 3.7,
          credits: 3,
        },
      ]);
      prisma.gpaCalculation.findMany.mockResolvedValue([
        {
          semesterId: SEMESTER_1_ID,
          gpa: 3.7,
          cgpa: 3.7,
          totalCredits: 3,
          calculatedAt: new Date('2026-06-01T09:00:00Z'),
        },
      ]);

      const res = await service.getMyResults(studentUser, { page: 1, pageSize: 25 });

      expect(res.student.id).toBe(STUDENT_1_ID);
      expect(res.items).toHaveLength(1);
      expect(res.gpa.latestCgpa).toBe(3.7);
      expect(res.gpa.semesters).toHaveLength(1);
    });

    it('getSessionResults returns paginated results for exam session', async () => {
      const prisma = createMockPrisma();
      const service = new ResultsService(prisma as any);

      prisma.examSession.findFirst.mockResolvedValue({
        id: SESSION_1_ID,
        name: '2026 Sem 1 Finals',
        status: 'closed',
      });
      prisma.examSchedule.findMany.mockResolvedValue([
        {
          courseOfferingId: OFFERING_1_ID,
          courseOffering: { semesterId: SEMESTER_1_ID },
        },
      ]);
      prisma.result.findMany.mockResolvedValue([{ id: RESULT_1_ID }]);
      prisma.result.count.mockResolvedValue(1);
      prisma.resultPublication.findMany.mockResolvedValue([{ id: 'pub-1' }]);

      const res = await service.getSessionResults(SESSION_1_ID, {
        page: 1,
        pageSize: 25,
      });

      expect(res.items).toHaveLength(1);
      expect(res.publications).toHaveLength(1);
      expect(res.meta.total).toBe(1);
    });
  });

  describe('AppealsModule', () => {
    it('validates attachment mimeType (PDF/JPG/PNG) and <= 10MB limit', () => {
      const invalidMime = createAppealSchema.safeParse({
        resultId: RESULT_1_ID,
        appealType: 'remark',
        justification: 'Please recheck question 3 marks.',
        attachments: [
          {
            fileKey: 'appeals/doc.txt',
            fileName: 'doc.txt',
            mimeType: 'text/plain',
            sizeBytes: 1024,
            checksum: 'abc123',
          },
        ],
      });
      expect(invalidMime.success).toBe(false);

      const oversized = createAppealSchema.safeParse({
        resultId: RESULT_1_ID,
        appealType: 'remark',
        justification: 'Please recheck question 3 marks.',
        attachments: [
          {
            fileKey: 'appeals/scan.pdf',
            fileName: 'scan.pdf',
            mimeType: 'application/pdf',
            sizeBytes: MAX_APPEAL_ATTACHMENT_BYTES + 1,
            checksum: 'abc123',
          },
        ],
      });
      expect(oversized.success).toBe(false);

      const valid = createAppealSchema.safeParse({
        resultId: RESULT_1_ID,
        appealType: 'remark',
        justification: 'Please recheck question 3 marks.',
        attachments: [
          {
            fileKey: 'appeals/scan.pdf',
            fileName: 'scan.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 204800,
            checksum: 'sha256:deadbeef',
          },
        ],
      });
      expect(valid.success).toBe(true);
    });

    it('prevents student from appealing another student result', async () => {
      const prisma = createMockPrisma();
      const service = new AppealsService(prisma as any);
      const studentUser = makeUser(STUDENT_USER_1_ID, ['STUDENT'], []);

      prisma.student.findFirst.mockResolvedValue({ id: STUDENT_1_ID });
      prisma.result.findFirst.mockResolvedValue({
        id: RESULT_1_ID,
        studentId: STUDENT_2_ID,
      });

      await expect(
        service.createAppeal(studentUser, {
          resultId: RESULT_1_ID,
          appealType: 'remark',
          justification: 'Requesting remark of exam script.',
          attachments: [],
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lists own appeals for student and full queue for reviewer/HoE', async () => {
      const prisma = createMockPrisma();
      const service = new AppealsService(prisma as any);
      const studentUser = makeUser(STUDENT_USER_1_ID, ['STUDENT'], []);
      const reviewer = makeUser(OFFICER_USER_ID, ['EXAMINATION_OFFICER'], [
        PERMISSIONS.APPEAL_REVIEW,
      ]);

      prisma.student.findFirst.mockResolvedValue({ id: STUDENT_1_ID });
      prisma.resultAppeal.findMany.mockResolvedValue([{ id: APPEAL_1_ID }]);
      prisma.resultAppeal.count.mockResolvedValue(1);

      await service.listAppeals(studentUser, { page: 1, pageSize: 25 });
      expect(prisma.resultAppeal.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ studentId: STUDENT_1_ID }),
        }),
      );

      await service.listAppeals(reviewer, { page: 1, pageSize: 25 });
      expect(prisma.resultAppeal.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { deletedAt: null },
        }),
      );
    });

    it('reviews an appeal and transitions it to under_review', async () => {
      const prisma = createMockPrisma();
      const service = new AppealsService(prisma as any);
      const reviewer = makeUser(OFFICER_USER_ID, ['EXAMINATION_OFFICER'], [
        PERMISSIONS.APPEAL_REVIEW,
      ]);

      prisma.resultAppeal.findFirst.mockResolvedValue({
        id: APPEAL_1_ID,
        status: 'submitted',
      });
      prisma.appealAssignment.upsert.mockResolvedValue({
        id: 'assign-1',
        appealId: APPEAL_1_ID,
        reviewerId: OFFICER_USER_ID,
      });
      prisma.resultAppeal.update.mockResolvedValue({
        id: APPEAL_1_ID,
        status: 'under_review',
      });

      const res = await service.reviewAppeal(APPEAL_1_ID, reviewer, {
        action: 'start_review',
      });

      expect(res.appeal.status).toBe('under_review');
      expect(prisma.appealAssignment.upsert).toHaveBeenCalledTimes(1);
    });

    it('requires newRawMark when approving an appeal in schema', () => {
      const missingMark = decideAppealSchema.safeParse({
        outcome: 'approved',
        reason: 'Marks updated after remarking.',
      });
      expect(missingMark.success).toBe(false);
    });

    it('approved appeal creates new GradeSheetRow version, GradeCorrection, Result, and updates GPA', async () => {
      const prisma = createMockPrisma();
      const service = new AppealsService(prisma as any);
      const hoe = makeUser(HOE_USER_ID, ['HEAD_OF_EXAMINATIONS'], [
        PERMISSIONS.APPEAL_DECIDE,
      ]);

      prisma.resultAppeal.findFirst.mockResolvedValue({
        id: APPEAL_1_ID,
        studentId: STUDENT_1_ID,
        resultId: RESULT_1_ID,
        status: 'under_review',
        result: {
          id: RESULT_1_ID,
          courseOfferingId: OFFERING_1_ID,
          courseOffering: {
            id: OFFERING_1_ID,
            semesterId: SEMESTER_1_ID,
            course: { id: 'c1', code: 'CS101', credits: 3 },
          },
        },
      });
      prisma.gradeScale.findFirst.mockResolvedValue(ACTIVE_SCALE);
      prisma.appealDecision.create.mockResolvedValue({
        id: 'dec-1',
        outcome: 'approved',
      });
      prisma.resultAppeal.update.mockResolvedValue({
        id: APPEAL_1_ID,
        status: 'approved',
      });
      prisma.gradeSheet.findFirst.mockResolvedValue({
        id: SHEET_1_ID,
        courseOfferingId: OFFERING_1_ID,
        versionNo: 1,
        status: 'locked',
        rows: [
          {
            studentId: STUDENT_1_ID,
            rawMark: 70,
            gradeLetter: 'B+',
            gradePoints: 3.3,
            scaleId: SCALE_1_ID,
          },
          {
            studentId: STUDENT_2_ID,
            rawMark: 60,
            gradeLetter: 'B',
            gradePoints: 3.0,
            scaleId: SCALE_1_ID,
          },
        ],
      });
      prisma.gradeSheet.create.mockResolvedValue({
        id: SHEET_2_ID,
        courseOfferingId: OFFERING_1_ID,
        versionNo: 2,
        status: 'locked',
      });
      prisma.gradeSheetRow.create.mockImplementation(
        async ({ data }: { data: any }) => ({ id: `row-${data.studentId}`, ...data }),
      );
      prisma.gradeCorrection.create.mockResolvedValue({
        id: 'corr-1',
        fromVersionNo: 1,
        toVersionNo: 2,
      });
      prisma.result.create.mockResolvedValue({
        id: 'res-new',
        gradeSheetId: SHEET_2_ID,
        gradeLetter: 'A+',
        gradePoints: 4.0,
      });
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
              course: { id: 'c1', credits: 3 },
            },
          },
        },
        {
          gradePoints: 3.0,
          gradeSheet: {
            id: 'sheet-other',
            courseOfferingId: OFFERING_2_ID,
            versionNo: 1,
            courseOffering: {
              id: OFFERING_2_ID,
              semesterId: SEMESTER_1_ID,
              course: { id: 'c2', credits: 3 },
            },
          },
        },
      ]);
      prisma.gpaCalculation.create.mockImplementation(
        async ({ data }: { data: any }) => ({ id: 'gpa-new', ...data }),
      );

      const res = (await service.decideAppeal(APPEAL_1_ID, hoe, {
        outcome: 'approved',
        reason: 'Totaling error confirmed on question 4',
        newRawMark: 88,
      })) as any;

      expect(res.appeal.status).toBe('approved');
      expect(res.gradeSheet?.versionNo).toBe(2);
      expect(res.gradeSheetRow?.gradeLetter).toBe('A+');
      expect(res.gradeSheetRow?.gradePoints).toBe(4.0);
      expect(prisma.gradeCorrection.create).toHaveBeenCalledTimes(1);
      expect(res.gpaCalculation?.gpa).toBe(3.5);
      expect(res.gpaCalculation?.cgpa).toBe(3.5);
    });
  });

  describe('DocumentsModule', () => {
    it('allows student to request transcript and officer to issue signed download URL', async () => {
      const prisma = createMockPrisma();
      const service = new DocumentsService(prisma as any);
      const studentUser = makeUser(STUDENT_USER_1_ID, ['STUDENT'], []);
      const officer = makeUser(OFFICER_USER_ID, ['EXAMINATION_OFFICER'], [
        PERMISSIONS.TRANSCRIPT_ISSUE,
      ]);

      prisma.student.findFirst.mockResolvedValue({ id: STUDENT_1_ID });
      prisma.transcriptRequest.create.mockResolvedValue({
        id: TRANSCRIPT_REQ_1_ID,
        studentId: STUDENT_1_ID,
        status: 'requested',
      });

      const created = await service.requestTranscript(studentUser, {});
      expect(created.status).toBe('requested');

      prisma.transcriptRequest.findFirst.mockResolvedValue({
        id: TRANSCRIPT_REQ_1_ID,
        studentId: STUDENT_1_ID,
        status: 'requested',
      });
      prisma.transcript.create.mockResolvedValue({
        id: 'trans-1',
        studentId: STUDENT_1_ID,
        transcriptRequestId: TRANSCRIPT_REQ_1_ID,
        fileKey: `transcripts/${STUDENT_1_ID}/${TRANSCRIPT_REQ_1_ID}.json`,
        issuedBy: OFFICER_USER_ID,
        issuedAt: new Date('2026-06-05T10:00:00Z'),
      });
      prisma.transcriptRequest.update.mockResolvedValue({
        id: TRANSCRIPT_REQ_1_ID,
        studentId: STUDENT_1_ID,
        status: 'issued',
        issuedAt: new Date('2026-06-05T10:00:00Z'),
      });

      const issued = await service.issueTranscript(TRANSCRIPT_REQ_1_ID, officer, {
        expiresInSeconds: 3600,
      });

      expect(issued.request.status).toBe('issued');
      expect(issued.downloadToken).toBeTruthy();
      expect(issued.downloadUrl).toContain(
        `/api/v1/transcripts/${TRANSCRIPT_REQ_1_ID}/download?token=`,
      );

      // Now test downloading with the signed token
      prisma.transcriptRequest.findFirst.mockResolvedValue({
        id: TRANSCRIPT_REQ_1_ID,
        studentId: STUDENT_1_ID,
        status: 'issued',
        student: {
          id: STUDENT_1_ID,
          userId: STUDENT_USER_1_ID,
          registrationNo: 'NSBM/2026/001',
          currentYear: 1,
          status: 'active',
          user: {
            id: STUDENT_USER_1_ID,
            fullName: 'Alice Perera',
            email: 'alice@nsbm.ac.lk',
          },
          programme: null,
        },
        transcripts: [
          {
            id: 'trans-1',
            fileKey: `transcripts/${STUDENT_1_ID}/${TRANSCRIPT_REQ_1_ID}.json`,
            issuedAt: new Date('2026-06-05T10:00:00Z'),
            issuedBy: OFFICER_USER_ID,
          },
        ],
      });
      prisma.result.findMany.mockResolvedValue([
        {
          id: RESULT_1_ID,
          courseOfferingId: OFFERING_1_ID,
          credits: 3,
          gradeLetter: 'A+',
          gradePoints: 4.0,
          publishedAt: new Date('2026-06-01T10:00:00Z'),
          gradeSheet: { id: SHEET_2_ID, versionNo: 2 },
          courseOffering: {
            id: OFFERING_1_ID,
            semesterId: SEMESTER_1_ID,
            course: { id: 'c1', code: 'CS101', title: 'Intro CS', credits: 3 },
            semester: {
              id: SEMESTER_1_ID,
              semesterNumber: 1,
              academicYear: { id: 'ay1', yearLabel: '2026' },
            },
          },
        },
      ]);
      prisma.gpaCalculation.findMany.mockResolvedValue([
        {
          semesterId: SEMESTER_1_ID,
          gpa: 4.0,
          cgpa: 4.0,
          totalCredits: 3,
          calculatedAt: new Date('2026-06-02T10:00:00Z'),
        },
      ]);

      const payload = await service.downloadTranscript(
        TRANSCRIPT_REQ_1_ID,
        studentUser,
        { token: issued.downloadToken },
      );

      expect(payload.transcriptId).toBe('trans-1');
      expect(payload.student.registrationNo).toBe('NSBM/2026/001');
      expect(payload.courses).toHaveLength(1);
      expect(payload.courses[0].gradeLetter).toBe('A+');
      expect(payload.gpaSummary.latestCgpa).toBe(4.0);
    });

    it('rejects tampered download token', async () => {
      const prisma = createMockPrisma();
      const service = new DocumentsService(prisma as any);
      const studentUser = makeUser(STUDENT_USER_1_ID, ['STUDENT'], []);

      prisma.transcriptRequest.findFirst.mockResolvedValue({
        id: TRANSCRIPT_REQ_1_ID,
        studentId: STUDENT_1_ID,
        status: 'issued',
        student: { id: STUDENT_1_ID, userId: STUDENT_USER_1_ID },
        transcripts: [{ id: 'trans-1' }],
      });

      await expect(
        service.downloadTranscript(TRANSCRIPT_REQ_1_ID, studentUser, {
          token: 'invalid.token',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when non-student requests transcript', async () => {
      const prisma = createMockPrisma();
      const service = new DocumentsService(prisma as any);
      const officer = makeUser(OFFICER_USER_ID, ['EXAMINATION_OFFICER'], []);

      prisma.student.findFirst.mockResolvedValue(null);

      await expect(service.requestTranscript(officer, {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
