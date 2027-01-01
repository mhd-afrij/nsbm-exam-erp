import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import {
  ALLOWED_PAPER_MIME_TYPES,
  ApprovePaperInput,
  CreatePaperInput,
  ListPapersQuery,
  ListPastPapersQuery,
  MAX_PAPER_FILE_SIZE_BYTES,
  PrintAuthoriseInput,
  ReviewPaperInput,
  SubmitPaperVersionInput,
} from './papers.schemas';

const USER_SUMMARY_SELECT = {
  id: true,
  fullName: true,
  email: true,
} as const;

const MIME_EXTENSION_MAP: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
};

@Injectable()
export class PapersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lists question papers with pagination and optional courseOfferingId / status filters.
   */
  async listPapers(query: ListPapersQuery) {
    const { page, pageSize, courseOfferingId, examScheduleId, status } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (courseOfferingId) where.courseOfferingId = courseOfferingId;
    if (examScheduleId) where.examScheduleId = examScheduleId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.questionPaper.findMany({
        where,
        include: {
          courseOffering: {
            include: {
              course: {
                select: { id: true, code: true, title: true },
              },
            },
          },
          examSchedule: {
            select: {
              id: true,
              examSessionId: true,
              startsAt: true,
              endsAt: true,
              status: true,
            },
          },
          versions: {
            where: { deletedAt: null },
            orderBy: { versionNo: 'desc' },
            take: 1,
            include: {
              submitter: { select: USER_SUMMARY_SELECT },
            },
          },
          _count: {
            select: { versions: true, printAuthorisations: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.questionPaper.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  /**
   * Returns a single question paper with its versions, reviews, approvals, and print authorisations.
   */
  async getPaper(id: string) {
    const paper = await this.prisma.questionPaper.findFirst({
      where: { id, deletedAt: null },
      include: {
        courseOffering: {
          include: {
            course: {
              select: { id: true, code: true, title: true },
            },
          },
        },
        examSchedule: {
          select: {
            id: true,
            examSessionId: true,
            startsAt: true,
            endsAt: true,
            status: true,
          },
        },
        versions: {
          where: { deletedAt: null },
          orderBy: { versionNo: 'desc' },
          include: {
            submitter: { select: USER_SUMMARY_SELECT },
            reviews: {
              orderBy: { createdAt: 'desc' },
              include: {
                reviewer: { select: USER_SUMMARY_SELECT },
              },
            },
            approvals: {
              orderBy: { createdAt: 'desc' },
              include: {
                approver: { select: USER_SUMMARY_SELECT },
              },
            },
          },
        },
        printAuthorisations: {
          orderBy: { authorisedAt: 'desc' },
          include: {
            authoriser: { select: USER_SUMMARY_SELECT },
          },
        },
      },
    });

    if (!paper) {
      throw new NotFoundException({
        code: 'PAPER_NOT_FOUND',
        message: `QuestionPaper ${id} not found`,
      });
    }

    return paper;
  }

  /**
   * Submits v1 of a question paper after validating PDF/DOCX <= 10MB metadata.
   */
  async createPaper(user: AuthenticatedUser, input: CreatePaperInput) {
    this.validateFileMetadata(input);

    const [offering, schedule, existingPaper] = await Promise.all([
      this.prisma.courseOffering.findFirst({
        where: { id: input.courseOfferingId, deletedAt: null },
      }),
      this.prisma.examSchedule.findFirst({
        where: { id: input.examScheduleId, deletedAt: null },
      }),
      this.prisma.questionPaper.findFirst({
        where: {
          courseOfferingId: input.courseOfferingId,
          examScheduleId: input.examScheduleId,
          deletedAt: null,
        },
      }),
    ]);

    if (!offering) {
      throw new NotFoundException({
        code: 'COURSE_OFFERING_NOT_FOUND',
        message: `CourseOffering ${input.courseOfferingId} not found`,
      });
    }

    if (!schedule) {
      throw new NotFoundException({
        code: 'EXAM_SCHEDULE_NOT_FOUND',
        message: `ExamSchedule ${input.examScheduleId} not found`,
      });
    }

    if (schedule.courseOfferingId !== input.courseOfferingId) {
      throw new BadRequestException({
        code: 'SCHEDULE_OFFERING_MISMATCH',
        message: 'ExamSchedule does not belong to the specified CourseOffering',
      });
    }

    if (existingPaper) {
      throw new ConflictException({
        code: 'PAPER_ALREADY_EXISTS',
        message:
          'A question paper already exists for this course offering and exam schedule; submit a new version instead',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const paper = await tx.questionPaper.create({
        data: {
          courseOfferingId: input.courseOfferingId,
          examScheduleId: input.examScheduleId,
          status: 'submitted',
        },
      });

      const version = await tx.questionPaperVersion.create({
        data: {
          questionPaperId: paper.id,
          versionNo: 1,
          fileKey: input.fileKey,
          checksum: input.checksum,
          submittedBy: user.id,
        },
      });

      return { ...paper, versions: [version] };
    });
  }

  /**
   * Submits a new version for an existing question paper that is not locked (approved/printed).
   */
  async submitVersion(
    id: string,
    user: AuthenticatedUser,
    input: SubmitPaperVersionInput,
  ) {
    this.validateFileMetadata(input);

    const paper = await this.prisma.questionPaper.findFirst({
      where: { id, deletedAt: null },
      include: {
        versions: {
          where: { deletedAt: null },
          orderBy: { versionNo: 'desc' },
          take: 1,
        },
      },
    });

    if (!paper) {
      throw new NotFoundException({
        code: 'PAPER_NOT_FOUND',
        message: `QuestionPaper ${id} not found`,
      });
    }

    if (paper.status === 'approved' || paper.status === 'printed') {
      throw new BadRequestException({
        code: 'PAPER_LOCKED',
        message: `Cannot submit a new version when paper status is '${paper.status}'`,
      });
    }

    const nextVersionNo = (paper.versions[0]?.versionNo ?? 0) + 1;

    return this.prisma.$transaction(async (tx) => {
      const version = await tx.questionPaperVersion.create({
        data: {
          questionPaperId: paper.id,
          versionNo: nextVersionNo,
          fileKey: input.fileKey,
          checksum: input.checksum,
          submittedBy: user.id,
        },
      });

      const updatedPaper = await tx.questionPaper.update({
        where: { id: paper.id },
        data: { status: 'submitted' },
      });

      return { ...updatedPaper, latestVersion: version };
    });
  }

  /**
   * Records an HoD / Internal Examiner review (approved | changes_requested) on a paper version.
   */
  async reviewPaper(
    id: string,
    user: AuthenticatedUser,
    input: ReviewPaperInput,
  ) {
    const paper = await this.loadPaperWithVersions(id);

    if (paper.status !== 'submitted' && paper.status !== 'under_review') {
      throw new BadRequestException({
        code: 'INVALID_PAPER_STATE',
        message: `Paper in status '${paper.status}' cannot be reviewed`,
      });
    }

    const targetVersion = this.resolveTargetVersion(
      paper.versions,
      input.paperVersionId,
    );

    const nextStatus =
      input.decision === 'approved' ? 'under_review' : 'rejected';

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.paperReview.create({
        data: {
          paperVersionId: targetVersion.id,
          reviewerId: user.id,
          decision: input.decision,
          comment: input.comment,
        },
      });

      const updatedPaper = await tx.questionPaper.update({
        where: { id: paper.id },
        data: { status: nextStatus },
      });

      return { paper: updatedPaper, review };
    });
  }

  /**
   * Records HoE final approval (or rejection) -> PaperApproval.
   */
  async approvePaper(
    id: string,
    user: AuthenticatedUser,
    input: ApprovePaperInput,
  ) {
    const paper = await this.loadPaperWithVersions(id, true);

    if (paper.status !== 'submitted' && paper.status !== 'under_review') {
      throw new BadRequestException({
        code: 'INVALID_PAPER_STATE',
        message: `Paper in status '${paper.status}' cannot be approved`,
      });
    }

    const targetVersion = this.resolveTargetVersion(
      paper.versions,
      input.paperVersionId,
    );

    if (input.decision === 'approved') {
      const hasApprovedReview = targetVersion.reviews?.some(
        (r) => r.decision === 'approved',
      );
      if (!hasApprovedReview) {
        throw new BadRequestException({
          code: 'REVIEW_REQUIRED',
          message:
            'Paper version must have an approved review before final HoE approval',
        });
      }
    }

    const nextStatus = input.decision === 'approved' ? 'approved' : 'rejected';

    return this.prisma.$transaction(async (tx) => {
      const approval = await tx.paperApproval.create({
        data: {
          paperVersionId: targetVersion.id,
          approverId: user.id,
          decision: input.decision,
          comment: input.comment,
        },
      });

      const updatedPaper = await tx.questionPaper.update({
        where: { id: paper.id },
        data: { status: nextStatus },
      });

      return { paper: updatedPaper, approval };
    });
  }

  /**
   * Issues an Exam Officer PrintAuthorisation for an approved question paper.
   */
  async authorisePrint(
    id: string,
    user: AuthenticatedUser,
    input: PrintAuthoriseInput,
  ) {
    const paper = await this.prisma.questionPaper.findFirst({
      where: { id, deletedAt: null },
    });

    if (!paper) {
      throw new NotFoundException({
        code: 'PAPER_NOT_FOUND',
        message: `QuestionPaper ${id} not found`,
      });
    }

    if (paper.status !== 'approved') {
      throw new BadRequestException({
        code: 'PAPER_NOT_APPROVED',
        message: `Only approved papers can be authorised for printing (current status: '${paper.status}')`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const printAuthorisation = await tx.printAuthorisation.create({
        data: {
          questionPaperId: paper.id,
          authorisedBy: user.id,
          quantity: input.quantity,
        },
      });

      const updatedPaper = await tx.questionPaper.update({
        where: { id: paper.id },
        data: { status: 'printed' },
      });

      return { paper: updatedPaper, printAuthorisation };
    });
  }

  /**
   * Lists archived past papers with pagination and optional courseId / year / search filters.
   */
  async listPastPapers(query: ListPastPapersQuery) {
    const { page, pageSize, courseId, year, search } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (courseId) where.courseId = courseId;
    if (year !== undefined) where.year = year;
    if (search) {
      where.course = {
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { title: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.pastPaper.findMany({
        where,
        include: {
          course: {
            select: { id: true, code: true, title: true },
          },
          uploader: {
            select: { id: true, fullName: true },
          },
        },
        orderBy: [{ year: 'desc' }, { versionNo: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.pastPaper.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  private validateFileMetadata(input: {
    fileKey: string;
    fileName?: string;
    mimeType: string;
    fileSizeBytes: number;
  }) {
    if (
      !(ALLOWED_PAPER_MIME_TYPES as readonly string[]).includes(input.mimeType)
    ) {
      throw new BadRequestException({
        code: 'INVALID_FILE_TYPE',
        message: 'Only PDF or DOCX files are allowed',
      });
    }

    if (
      !Number.isInteger(input.fileSizeBytes) ||
      input.fileSizeBytes <= 0 ||
      input.fileSizeBytes > MAX_PAPER_FILE_SIZE_BYTES
    ) {
      throw new BadRequestException({
        code: 'FILE_TOO_LARGE',
        message: 'File size must be between 1 byte and 10 MB',
      });
    }

    const expectedExt = MIME_EXTENSION_MAP[input.mimeType];
    const nameToCheck = input.fileName ?? input.fileKey;
    const lowerName = nameToCheck.toLowerCase();
    if (
      (lowerName.endsWith('.pdf') || lowerName.endsWith('.docx')) &&
      !lowerName.endsWith(expectedExt)
    ) {
      throw new BadRequestException({
        code: 'FILE_EXTENSION_MISMATCH',
        message: `File extension does not match mimeType ${input.mimeType}`,
      });
    }
  }

  private async loadPaperWithVersions(id: string, includeReviews = false) {
    const paper = await this.prisma.questionPaper.findFirst({
      where: { id, deletedAt: null },
      include: {
        versions: {
          where: { deletedAt: null },
          orderBy: { versionNo: 'desc' },
          ...(includeReviews ? { include: { reviews: true } } : {}),
        },
      },
    });

    if (!paper) {
      throw new NotFoundException({
        code: 'PAPER_NOT_FOUND',
        message: `QuestionPaper ${id} not found`,
      });
    }

    return paper as typeof paper & {
      versions: Array<{
        id: string;
        versionNo: number;
        reviews?: Array<{ decision: string }>;
      }>;
    };
  }

  private resolveTargetVersion<T extends { id: string }>(
    versions: T[],
    requestedVersionId?: string,
  ): T {
    if (versions.length === 0) {
      throw new BadRequestException({
        code: 'NO_PAPER_VERSIONS',
        message: 'QuestionPaper has no submitted versions',
      });
    }

    if (!requestedVersionId) {
      return versions[0];
    }

    const found = versions.find((v) => v.id === requestedVersionId);
    if (!found) {
      throw new NotFoundException({
        code: 'PAPER_VERSION_NOT_FOUND',
        message: `QuestionPaperVersion ${requestedVersionId} not found for this paper`,
      });
    }

    return found;
  }
}
