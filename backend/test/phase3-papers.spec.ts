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
  MAX_PAPER_FILE_SIZE_BYTES,
  createPaperSchema,
  printAuthoriseSchema,
} from '../src/modules/papers/papers.schemas';
import { PapersService } from '../src/modules/papers/papers.service';

const LECTURER_USER_ID = '11111111-1111-4111-8111-111111111111';
const HOD_USER_ID = '22222222-2222-4222-8222-222222222222';
const HOE_USER_ID = '33333333-3333-4333-8333-333333333333';
const OFFICER_USER_ID = '44444444-4444-4444-8444-444444444444';
const OFFERING_ID = '55555555-5555-4555-8555-555555555551';
const SCHEDULE_ID = '66666666-6666-4666-8666-666666666661';
const PAPER_ID = '77777777-7777-4777-8777-777777777771';
const VERSION_1_ID = '88888888-8888-4888-8888-888888888881';
const VERSION_2_ID = '88888888-8888-4888-8888-888888888882';
const COURSE_ID = '99999999-9999-4999-8999-999999999991';

function makeUser(
  id: string,
  roles: string[],
  permissions: string[],
): AuthenticatedUser {
  return {
    id,
    email: `${roles[0].toLowerCase()}@nsbm.ac.lk`,
    fullName: `Test ${roles[0]}`,
    status: 'active',
    mfaEnabled: false,
    mfaRequired: false,
    roles,
    permissions,
    scopes: [],
    sessionId: `sess-${id}`,
  };
}

function createMockPrisma() {
  const prisma: Record<string, any> = {
    courseOffering: {
      findFirst: jest.fn(),
    },
    examSchedule: {
      findFirst: jest.fn(),
    },
    questionPaper: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    questionPaperVersion: {
      create: jest.fn(),
    },
    paperReview: {
      create: jest.fn(),
    },
    paperApproval: {
      create: jest.fn(),
    },
    printAuthorisation: {
      create: jest.fn(),
    },
    pastPaper: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => any) => fn(prisma));
  return prisma;
}

describe('Phase 3 Question Papers & Past Papers', () => {
  const lecturer = makeUser(
    LECTURER_USER_ID,
    ['LECTURER'],
    [PERMISSIONS.PAPER_SUBMIT],
  );
  const hod = makeUser(HOD_USER_ID, ['HOD'], [PERMISSIONS.PAPER_REVIEW]);
  const hoe = makeUser(HOE_USER_ID, ['HOE'], [PERMISSIONS.PAPER_APPROVE]);
  const examOfficer = makeUser(
    OFFICER_USER_ID,
    ['EXAM_OFFICER'],
    [PERMISSIONS.PAPER_PRINT_AUTHORIZE],
  );

  describe('Listing and fetching papers', () => {
    it('lists paginated question papers filtered by courseOfferingId and status', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.questionPaper.findMany.mockResolvedValue([
        { id: PAPER_ID, courseOfferingId: OFFERING_ID, status: 'submitted' },
      ]);
      prisma.questionPaper.count.mockResolvedValue(1);

      const result = await service.listPapers({
        page: 2,
        pageSize: 10,
        courseOfferingId: OFFERING_ID,
        status: 'submitted',
      });

      expect(prisma.questionPaper.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            courseOfferingId: OFFERING_ID,
            status: 'submitted',
          },
          skip: 10,
          take: 10,
        }),
      );
      expect(result).toEqual({
        data: [{ id: PAPER_ID, courseOfferingId: OFFERING_ID, status: 'submitted' }],
        total: 1,
        page: 2,
        pageSize: 10,
      });
    });

    it('gets a paper with versions, reviews, approvals, and printAuthorisations', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);
      const mockPaper = {
        id: PAPER_ID,
        status: 'printed',
        versions: [
          {
            id: VERSION_1_ID,
            versionNo: 1,
            reviews: [{ id: 'rev-1', decision: 'approved' }],
            approvals: [{ id: 'app-1', decision: 'approved' }],
          },
        ],
        printAuthorisations: [{ id: 'print-1', quantity: 120 }],
      };
      prisma.questionPaper.findFirst.mockResolvedValue(mockPaper);

      const result = await service.getPaper(PAPER_ID);
      expect(result).toEqual(mockPaper);
      expect(prisma.questionPaper.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: PAPER_ID, deletedAt: null },
        }),
      );
    });

    it('throws NotFoundException when paper does not exist', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);
      prisma.questionPaper.findFirst.mockResolvedValue(null);

      await expect(service.getPaper(PAPER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('Submitting v1 and new versions', () => {
    it('submits v1 with valid PDF metadata <= 10MB', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.courseOffering.findFirst.mockResolvedValue({ id: OFFERING_ID });
      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_ID,
        courseOfferingId: OFFERING_ID,
      });
      prisma.questionPaper.findFirst.mockResolvedValue(null);
      prisma.questionPaper.create.mockResolvedValue({
        id: PAPER_ID,
        courseOfferingId: OFFERING_ID,
        examScheduleId: SCHEDULE_ID,
        status: 'submitted',
      });
      prisma.questionPaperVersion.create.mockResolvedValue({
        id: VERSION_1_ID,
        questionPaperId: PAPER_ID,
        versionNo: 1,
        fileKey: 'papers/cs101-v1.pdf',
        checksum: 'abcdef123456',
        submittedBy: LECTURER_USER_ID,
      });

      const result = await service.createPaper(lecturer, {
        courseOfferingId: OFFERING_ID,
        examScheduleId: SCHEDULE_ID,
        fileKey: 'papers/cs101-v1.pdf',
        checksum: 'abcdef123456',
        mimeType: 'application/pdf',
        fileSizeBytes: 2_500_000,
      });

      expect(result.status).toBe('submitted');
      expect(result.versions).toHaveLength(1);
      expect(result.versions[0].versionNo).toBe(1);
    });

    it('rejects files larger than 10MB or non-PDF/DOCX mime types', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      await expect(
        service.createPaper(lecturer, {
          courseOfferingId: OFFERING_ID,
          examScheduleId: SCHEDULE_ID,
          fileKey: 'papers/cs101-v1.pdf',
          checksum: 'abcdef123456',
          mimeType: 'application/pdf',
          fileSizeBytes: MAX_PAPER_FILE_SIZE_BYTES + 1,
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createPaper(lecturer, {
          courseOfferingId: OFFERING_ID,
          examScheduleId: SCHEDULE_ID,
          fileKey: 'papers/cs101-v1.txt',
          checksum: 'abcdef123456',
          mimeType: 'text/plain' as any,
          fileSizeBytes: 1024,
        }),
      ).rejects.toThrow(BadRequestException);

      const parsed = createPaperSchema.safeParse({
        courseOfferingId: OFFERING_ID,
        examScheduleId: SCHEDULE_ID,
        fileKey: 'papers/cs101-v1.docx',
        checksum: 'abcdef123456',
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSizeBytes: MAX_PAPER_FILE_SIZE_BYTES,
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects duplicate paper creation for the same offering and schedule', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.courseOffering.findFirst.mockResolvedValue({ id: OFFERING_ID });
      prisma.examSchedule.findFirst.mockResolvedValue({
        id: SCHEDULE_ID,
        courseOfferingId: OFFERING_ID,
      });
      prisma.questionPaper.findFirst.mockResolvedValue({ id: PAPER_ID });

      await expect(
        service.createPaper(lecturer, {
          courseOfferingId: OFFERING_ID,
          examScheduleId: SCHEDULE_ID,
          fileKey: 'papers/cs101-v1.docx',
          checksum: 'abcdef123456',
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSizeBytes: 1024,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('submits a new incremented version and prevents submissions on locked papers', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'rejected',
        versions: [{ id: VERSION_1_ID, versionNo: 1 }],
      });
      prisma.questionPaperVersion.create.mockResolvedValue({
        id: VERSION_2_ID,
        questionPaperId: PAPER_ID,
        versionNo: 2,
        fileKey: 'papers/cs101-v2.pdf',
        checksum: 'fedcba654321',
        submittedBy: LECTURER_USER_ID,
      });
      prisma.questionPaper.update.mockResolvedValue({
        id: PAPER_ID,
        status: 'submitted',
      });

      const updated = await service.submitVersion(PAPER_ID, lecturer, {
        fileKey: 'papers/cs101-v2.pdf',
        checksum: 'fedcba654321',
        mimeType: 'application/pdf',
        fileSizeBytes: 512_000,
      });

      expect(updated.status).toBe('submitted');
      expect(updated.latestVersion.versionNo).toBe(2);

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'approved',
        versions: [{ id: VERSION_2_ID, versionNo: 2 }],
      });

      await expect(
        service.submitVersion(PAPER_ID, lecturer, {
          fileKey: 'papers/cs101-v3.pdf',
          checksum: '111122223333',
          mimeType: 'application/pdf',
          fileSizeBytes: 512_000,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Review, HoE approval, and Print authorisation workflow', () => {
    it('records HoD/Internal Examiner review as under_review or rejected', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'submitted',
        versions: [{ id: VERSION_1_ID, versionNo: 1 }],
      });
      prisma.paperReview.create.mockResolvedValue({
        id: 'rev-1',
        paperVersionId: VERSION_1_ID,
        reviewerId: HOD_USER_ID,
        decision: 'changes_requested',
        comment: 'Clarify question 3',
      });
      prisma.questionPaper.update.mockResolvedValue({
        id: PAPER_ID,
        status: 'rejected',
      });

      const changesResult = await service.reviewPaper(PAPER_ID, hod, {
        decision: 'changes_requested',
        comment: 'Clarify question 3',
      });
      expect(changesResult.paper.status).toBe('rejected');

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'submitted',
        versions: [{ id: VERSION_2_ID, versionNo: 2 }],
      });
      prisma.paperReview.create.mockResolvedValue({
        id: 'rev-2',
        paperVersionId: VERSION_2_ID,
        reviewerId: HOD_USER_ID,
        decision: 'approved',
      });
      prisma.questionPaper.update.mockResolvedValue({
        id: PAPER_ID,
        status: 'under_review',
      });

      const approvedResult = await service.reviewPaper(PAPER_ID, hod, {
        decision: 'approved',
      });
      expect(approvedResult.paper.status).toBe('under_review');
    });

    it('requires an approved review before HoE final approval and creates PaperApproval', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'submitted',
        versions: [{ id: VERSION_1_ID, versionNo: 1, reviews: [] }],
      });

      await expect(
        service.approvePaper(PAPER_ID, hoe, { decision: 'approved' }),
      ).rejects.toThrow(BadRequestException);

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'under_review',
        versions: [
          {
            id: VERSION_2_ID,
            versionNo: 2,
            reviews: [{ decision: 'approved' }],
          },
        ],
      });
      prisma.paperApproval.create.mockResolvedValue({
        id: 'app-1',
        paperVersionId: VERSION_2_ID,
        approverId: HOE_USER_ID,
        decision: 'approved',
      });
      prisma.questionPaper.update.mockResolvedValue({
        id: PAPER_ID,
        status: 'approved',
      });

      const approved = await service.approvePaper(PAPER_ID, hoe, {
        decision: 'approved',
        comment: 'Ready for print',
      });
      expect(approved.paper.status).toBe('approved');
      expect(approved.approval.approverId).toBe(HOE_USER_ID);
    });

    it('authorises printing only for approved papers and updates status to printed', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'under_review',
      });

      await expect(
        service.authorisePrint(PAPER_ID, examOfficer, { quantity: 150 }),
      ).rejects.toThrow(BadRequestException);

      prisma.questionPaper.findFirst.mockResolvedValueOnce({
        id: PAPER_ID,
        status: 'approved',
      });
      prisma.printAuthorisation.create.mockResolvedValue({
        id: 'print-1',
        questionPaperId: PAPER_ID,
        authorisedBy: OFFICER_USER_ID,
        quantity: 150,
      });
      prisma.questionPaper.update.mockResolvedValue({
        id: PAPER_ID,
        status: 'printed',
      });

      const printResult = await service.authorisePrint(PAPER_ID, examOfficer, {
        quantity: 150,
      });
      expect(printResult.paper.status).toBe('printed');
      expect(printResult.printAuthorisation.quantity).toBe(150);
      expect(printAuthoriseSchema.safeParse({ quantity: 0 }).success).toBe(false);
    });
  });

  describe('Past papers archive', () => {
    it('lists paginated archived past papers with optional filters', async () => {
      const prisma = createMockPrisma();
      const service = new PapersService(prisma as any);

      prisma.pastPaper.findMany.mockResolvedValue([
        {
          id: 'past-1',
          courseId: COURSE_ID,
          year: 2025,
          versionNo: 1,
          fileKey: 'past-papers/cs101-2025.pdf',
        },
      ]);
      prisma.pastPaper.count.mockResolvedValue(1);

      const result = await service.listPastPapers({
        page: 1,
        pageSize: 25,
        courseId: COURSE_ID,
        year: 2025,
        search: 'CS101',
      });

      expect(prisma.pastPaper.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deletedAt: null,
            courseId: COURSE_ID,
            year: 2025,
            course: {
              OR: [
                { code: { contains: 'CS101', mode: 'insensitive' } },
                { title: { contains: 'CS101', mode: 'insensitive' } },
              ],
            },
          },
          skip: 0,
          take: 25,
        }),
      );
      expect(result.total).toBe(1);
      expect(result.data).toHaveLength(1);
    });
  });
});
