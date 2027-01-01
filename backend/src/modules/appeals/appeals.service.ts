import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateAppealInput,
  DecideAppealInput,
  ListAppealsQuery,
  ReviewAppealInput,
} from './appeals.schemas';

interface ScaleEntryLike {
  gradeLetter: string;
  minMark: unknown;
  maxMark: unknown;
  gradePoints: unknown;
}

interface GradeScaleWithEntries {
  id: string;
  name: string;
  entries: ScaleEntryLike[];
}

function roundToTwoDecimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const APPEAL_DEADLINE_DAYS = 14;

@Injectable()
export class AppealsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveActiveGradeScale(
    scaleId?: string,
  ): Promise<GradeScaleWithEntries> {
    const now = new Date();
    const scale = scaleId
      ? await this.prisma.gradeScale.findFirst({
          where: { id: scaleId, deletedAt: null },
          include: { entries: { where: { deletedAt: null } } },
        })
      : await this.prisma.gradeScale.findFirst({
          where: {
            deletedAt: null,
            validFrom: { lte: now },
            OR: [{ validTo: null }, { validTo: { gte: now } }],
          },
          include: { entries: { where: { deletedAt: null } } },
          orderBy: [{ validFrom: 'desc' }, { versionNo: 'desc' }],
        });

    if (!scale) {
      throw scaleId
        ? new NotFoundException(`Grade scale ${scaleId} not found`)
        : new BadRequestException('No active grade scale is configured');
    }

    if (scale.entries.length === 0) {
      throw new BadRequestException(
        `Grade scale ${scale.name} has no grade entries`,
      );
    }

    return scale;
  }

  private resolveGradeForMark(rawMark: number, scale: GradeScaleWithEntries) {
    const sorted = [...scale.entries].sort(
      (a, b) => Number(b.minMark) - Number(a.minMark),
    );
    const matched = sorted.find(
      (entry) =>
        rawMark >= Number(entry.minMark) && rawMark <= Number(entry.maxMark),
    );

    if (!matched) {
      throw new BadRequestException(
        `No grade scale entry matches rawMark ${rawMark} in scale ${scale.name}`,
      );
    }

    return {
      gradeLetter: matched.gradeLetter,
      gradePoints: Number(matched.gradePoints),
      scaleId: scale.id,
    };
  }

  async createAppeal(user: AuthenticatedUser, input: CreateAppealInput) {
    const student = await this.prisma.student.findFirst({
      where: { userId: user.id, deletedAt: null },
      select: { id: true },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found for current user');
    }

    const result = await this.prisma.result.findFirst({
      where: { id: input.resultId, deletedAt: null },
      select: { id: true, studentId: true },
    });

    if (!result) {
      throw new NotFoundException(`Published result ${input.resultId} not found`);
    }

    if (result.studentId !== student.id) {
      throw new ForbiddenException(
        'You can only submit an appeal for your own published results',
      );
    }

    const existingOpen = await this.prisma.resultAppeal.findFirst({
      where: {
        studentId: student.id,
        resultId: result.id,
        deletedAt: null,
        status: { in: ['submitted', 'under_review', 'info_requested'] },
      },
      select: { id: true, status: true },
    });

    if (existingOpen) {
      throw new ConflictException(
        `An active appeal (${existingOpen.id}, status '${existingOpen.status}') already exists for this result`,
      );
    }

    const deadlineAt = new Date(
      Date.now() + APPEAL_DEADLINE_DAYS * 24 * 60 * 60 * 1000,
    );

    return this.prisma.$transaction(async (tx) => {
      return tx.resultAppeal.create({
        data: {
          studentId: student.id,
          resultId: result.id,
          appealType: input.appealType,
          justification: input.justification,
          status: 'submitted',
          deadlineAt,
          attachments:
            input.attachments.length > 0
              ? {
                  create: input.attachments.map((att) => ({
                    fileKey: att.fileKey,
                    fileName: att.fileName,
                    mimeType: att.mimeType,
                    sizeBytes: att.sizeBytes,
                    checksum: att.checksum,
                  })),
                }
              : undefined,
        },
        include: {
          attachments: true,
        },
      });
    });
  }

  async listAppeals(user: AuthenticatedUser, query: ListAppealsQuery) {
    const isReviewerOrDecider =
      user.permissions.includes(PERMISSIONS.APPEAL_REVIEW) ||
      user.permissions.includes(PERMISSIONS.APPEAL_DECIDE);

    let studentIdFilter: string | undefined;
    if (!isReviewerOrDecider) {
      const student = await this.prisma.student.findFirst({
        where: { userId: user.id, deletedAt: null },
        select: { id: true },
      });

      if (!student) {
        throw new NotFoundException(
          'Student profile not found for current user',
        );
      }
      studentIdFilter = student.id;
    }

    const where = {
      deletedAt: null,
      ...(studentIdFilter ? { studentId: studentIdFilter } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.appealType ? { appealType: query.appealType } : {}),
    };

    const skip = (query.page - 1) * query.pageSize;

    const [items, total] = await Promise.all([
      this.prisma.resultAppeal.findMany({
        where,
        include: {
          student: {
            select: {
              id: true,
              registrationNo: true,
              user: { select: { id: true, fullName: true, email: true } },
            },
          },
          result: {
            select: {
              id: true,
              gradeLetter: true,
              gradePoints: true,
              credits: true,
              courseOffering: {
                select: {
                  id: true,
                  semesterId: true,
                  course: {
                    select: { id: true, code: true, title: true },
                  },
                },
              },
            },
          },
          attachments: { where: { deletedAt: null } },
          assignments: { where: { deletedAt: null } },
          decisions: { orderBy: { decidedAt: 'desc' } },
        },
        orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.pageSize,
      }),
      this.prisma.resultAppeal.count({ where }),
    ]);

    return {
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize) || 1,
      },
    };
  }

  async reviewAppeal(
    id: string,
    user: AuthenticatedUser,
    input: ReviewAppealInput,
  ) {
    const appeal = await this.prisma.resultAppeal.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true },
    });

    if (!appeal) {
      throw new NotFoundException(`Appeal ${id} not found`);
    }

    if (appeal.status === 'approved' || appeal.status === 'rejected') {
      throw new ConflictException(
        `Appeal ${id} is already finalized with status '${appeal.status}'`,
      );
    }

    if (input.action === 'request_info') {
      return this.prisma.$transaction(async (tx) => {
        const infoRequest = await tx.appealInfoRequest.create({
          data: {
            appealId: id,
            requestedBy: user.id,
            message: input.message!,
          },
        });

        const updatedAppeal = await tx.resultAppeal.update({
          where: { id },
          data: { status: 'info_requested' },
        });

        return { appeal: updatedAppeal, infoRequest };
      });
    }

    const reviewerId = input.reviewerId ?? user.id;

    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.appealAssignment.upsert({
        where: { appealId: id },
        update: {
          reviewerId,
          assignedBy: user.id,
          assignedAt: new Date(),
          deletedAt: null,
        },
        create: {
          appealId: id,
          reviewerId,
          assignedBy: user.id,
        },
      });

      const updatedAppeal = await tx.resultAppeal.update({
        where: { id },
        data: { status: 'under_review' },
      });

      return { appeal: updatedAppeal, assignment };
    });
  }

  async decideAppeal(
    id: string,
    user: AuthenticatedUser,
    input: DecideAppealInput,
  ) {
    const appeal = await this.prisma.resultAppeal.findFirst({
      where: { id, deletedAt: null },
      include: {
        result: {
          include: {
            courseOffering: {
              select: {
                id: true,
                semesterId: true,
                course: { select: { id: true, code: true, credits: true } },
              },
            },
          },
        },
      },
    });

    if (!appeal) {
      throw new NotFoundException(`Appeal ${id} not found`);
    }

    if (appeal.status === 'approved' || appeal.status === 'rejected') {
      throw new ConflictException(
        `Appeal ${id} has already been decided ('${appeal.status}')`,
      );
    }

    if (input.outcome === 'rejected') {
      return this.prisma.$transaction(async (tx) => {
        const decision = await tx.appealDecision.create({
          data: {
            appealId: id,
            decidedBy: user.id,
            outcome: 'rejected',
            reason: input.reason,
          },
        });

        const updatedAppeal = await tx.resultAppeal.update({
          where: { id },
          data: { status: 'rejected' },
        });

        return { appeal: updatedAppeal, decision };
      });
    }

    if (input.newRawMark === undefined) {
      throw new BadRequestException(
        'newRawMark is required when approving an appeal',
      );
    }

    const scale = await this.resolveActiveGradeScale(input.scaleId);
    const resolvedGrade = this.resolveGradeForMark(input.newRawMark, scale);

    return this.prisma.$transaction(async (tx) => {
      const decision = await tx.appealDecision.create({
        data: {
          appealId: id,
          decidedBy: user.id,
          outcome: 'approved',
          reason: input.reason,
        },
      });

      const updatedAppeal = await tx.resultAppeal.update({
        where: { id },
        data: { status: 'approved' },
      });

      const latestSheet = await tx.gradeSheet.findFirst({
        where: {
          courseOfferingId: appeal.result.courseOfferingId,
          deletedAt: null,
        },
        orderBy: { versionNo: 'desc' },
        include: { rows: true },
      });

      if (!latestSheet) {
        throw new NotFoundException(
          `No grade sheet found for course offering ${appeal.result.courseOfferingId}`,
        );
      }

      const toVersionNo = latestSheet.versionNo + 1;
      const lockedAt = new Date();

      const newSheet = await tx.gradeSheet.create({
        data: {
          courseOfferingId: appeal.result.courseOfferingId,
          versionNo: toVersionNo,
          status: 'locked',
          lockedAt,
          createdBy: user.id,
        },
      });

      const mergedByStudent = new Map<
        string,
        {
          rawMark: number;
          gradeLetter: string;
          gradePoints: number;
          scaleId: string;
        }
      >();

      for (const existingRow of latestSheet.rows) {
        mergedByStudent.set(existingRow.studentId, {
          rawMark: Number(existingRow.rawMark),
          gradeLetter: existingRow.gradeLetter,
          gradePoints: Number(existingRow.gradePoints),
          scaleId: existingRow.scaleId,
        });
      }

      mergedByStudent.set(appeal.studentId, {
        rawMark: input.newRawMark!,
        gradeLetter: resolvedGrade.gradeLetter,
        gradePoints: resolvedGrade.gradePoints,
        scaleId: resolvedGrade.scaleId,
      });

      let updatedStudentRow = null;
      for (const [studentId, rowData] of mergedByStudent.entries()) {
        const createdRow = await tx.gradeSheetRow.create({
          data: {
            gradeSheetId: newSheet.id,
            studentId,
            rawMark: rowData.rawMark,
            gradeLetter: rowData.gradeLetter,
            gradePoints: rowData.gradePoints,
            scaleId: rowData.scaleId,
          },
        });
        if (studentId === appeal.studentId) {
          updatedStudentRow = createdRow;
        }
      }

      const correction = await tx.gradeCorrection.create({
        data: {
          gradeSheetId: newSheet.id,
          fromVersionNo: latestSheet.versionNo,
          toVersionNo,
          reason: `Appeal ${id} approved: ${input.reason}`,
          requestedBy: user.id,
          approvedBy: user.id,
        },
      });

      const updatedResult = await tx.result.create({
        data: {
          studentId: appeal.studentId,
          courseOfferingId: appeal.result.courseOfferingId,
          gradeSheetId: newSheet.id,
          gradeLetter: resolvedGrade.gradeLetter,
          gradePoints: resolvedGrade.gradePoints,
          credits: appeal.result.courseOffering.course.credits,
          publishedAt: lockedAt,
        },
      });

      const allStudentRows = await tx.gradeSheetRow.findMany({
        where: {
          studentId: appeal.studentId,
          gradeSheet: {
            deletedAt: null,
            status: { in: ['approved', 'locked'] },
          },
        },
        include: {
          gradeSheet: {
            select: {
              id: true,
              courseOfferingId: true,
              versionNo: true,
              courseOffering: {
                select: {
                  id: true,
                  semesterId: true,
                  course: { select: { id: true, credits: true } },
                },
              },
            },
          },
        },
        orderBy: [{ gradeSheet: { versionNo: 'desc' } }, { createdAt: 'desc' }],
      });

      const latestByCourseOffering = new Map<
        string,
        (typeof allStudentRows)[number]
      >();
      for (const row of allStudentRows) {
        const offeringId = row.gradeSheet.courseOfferingId;
        if (!latestByCourseOffering.has(offeringId)) {
          latestByCourseOffering.set(offeringId, row);
        }
      }

      const targetSemesterId = appeal.result.courseOffering.semesterId;
      let semesterCredits = 0;
      let semesterWeightedPoints = 0;
      let totalCredits = 0;
      let totalWeightedPoints = 0;

      for (const row of latestByCourseOffering.values()) {
        const credits = row.gradeSheet.courseOffering.course.credits;
        const gradePoints = Number(row.gradePoints);
        const weighted = gradePoints * credits;

        totalCredits += credits;
        totalWeightedPoints += weighted;

        if (row.gradeSheet.courseOffering.semesterId === targetSemesterId) {
          semesterCredits += credits;
          semesterWeightedPoints += weighted;
        }
      }

      const gpa =
        semesterCredits > 0
          ? roundToTwoDecimals(semesterWeightedPoints / semesterCredits)
          : 0;
      const cgpa =
        totalCredits > 0
          ? roundToTwoDecimals(totalWeightedPoints / totalCredits)
          : 0;

      const gpaCalculation = await tx.gpaCalculation.create({
        data: {
          studentId: appeal.studentId,
          semesterId: targetSemesterId,
          gpa,
          cgpa,
          gradeScaleId: scale.id,
          totalCredits,
          totalGradePoints: roundToTwoDecimals(totalWeightedPoints),
        },
      });

      return {
        appeal: updatedAppeal,
        decision,
        gradeSheet: newSheet,
        gradeSheetRow: updatedStudentRow,
        correction,
        result: updatedResult,
        gpaCalculation,
      };
    });
  }
}
