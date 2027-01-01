import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ApproveGradeSheetInput,
  CalculateGpaInput,
  CreateCorrectionInput,
  CreateOrGetGradeSheetInput,
  GradeSheetRowInput,
  ListGradeSheetsQuery,
  SaveGradeSheetRowsInput,
  VerifyGradeSheetInput,
} from './grading.schemas';

const USER_SUMMARY_SELECT = {
  id: true,
  fullName: true,
  email: true,
} as const;

interface ResolvedGrade {
  gradeLetter: string;
  gradePoints: number;
  scaleId: string;
}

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

function normalizeRowsInput(
  input: SaveGradeSheetRowsInput | CreateCorrectionInput,
): GradeSheetRowInput[] {
  if ('rows' in input) {
    return input.rows;
  }
  return [{ studentId: input.studentId, rawMark: input.rawMark }];
}

@Injectable()
export class GradingService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveActiveGradeScale(
    scaleId?: string,
  ): Promise<GradeScaleWithEntries> {
    const now = new Date();
    const scale = scaleId
      ? await this.prisma.gradeScale.findFirst({
          where: { id: scaleId, deletedAt: null },
          include: {
            entries: { where: { deletedAt: null } },
          },
        })
      : await this.prisma.gradeScale.findFirst({
          where: {
            deletedAt: null,
            validFrom: { lte: now },
            OR: [{ validTo: null }, { validTo: { gte: now } }],
          },
          include: {
            entries: { where: { deletedAt: null } },
          },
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

  private resolveGradeForMark(
    rawMark: number,
    scale: GradeScaleWithEntries,
  ): ResolvedGrade {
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

  async listSheets(query: ListGradeSheetsQuery) {
    const { page, pageSize, courseOfferingId, examSessionId, status } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (courseOfferingId) where.courseOfferingId = courseOfferingId;
    if (status) where.status = status;
    if (examSessionId) {
      where.courseOffering = {
        examSchedules: {
          some: { examSessionId, deletedAt: null },
        },
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.gradeSheet.findMany({
        where,
        include: {
          courseOffering: {
            include: {
              course: {
                select: { id: true, code: true, title: true, credits: true },
              },
              semester: {
                select: { id: true, semesterNumber: true, academicYearId: true },
              },
            },
          },
          creator: { select: USER_SUMMARY_SELECT },
          _count: {
            select: {
              rows: true,
              verifications: true,
              approvals: true,
              corrections: true,
            },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { versionNo: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.gradeSheet.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getSheet(id: string) {
    const sheet = await this.prisma.gradeSheet.findFirst({
      where: { id, deletedAt: null },
      include: {
        courseOffering: {
          include: {
            course: {
              select: { id: true, code: true, title: true, credits: true },
            },
            semester: {
              select: { id: true, semesterNumber: true, academicYearId: true },
            },
          },
        },
        creator: { select: USER_SUMMARY_SELECT },
        rows: {
          include: {
            student: {
              select: {
                id: true,
                registrationNo: true,
                user: { select: USER_SUMMARY_SELECT },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        verifications: {
          include: {
            verifier: { select: USER_SUMMARY_SELECT },
          },
          orderBy: { createdAt: 'desc' },
        },
        approvals: {
          include: {
            approver: { select: USER_SUMMARY_SELECT },
          },
          orderBy: { createdAt: 'desc' },
        },
        corrections: {
          include: {
            requester: { select: USER_SUMMARY_SELECT },
            approver: { select: USER_SUMMARY_SELECT },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!sheet) {
      throw new NotFoundException(`Grade sheet ${id} not found`);
    }

    return sheet;
  }

  async createOrGetSheet(
    user: AuthenticatedUser,
    input: CreateOrGetGradeSheetInput,
  ) {
    const [courseOffering, examSession] = await Promise.all([
      this.prisma.courseOffering.findFirst({
        where: { id: input.courseOfferingId, deletedAt: null },
        select: { id: true },
      }),
      this.prisma.examSession.findFirst({
        where: { id: input.examSessionId, deletedAt: null },
        select: { id: true },
      }),
    ]);

    if (!courseOffering) {
      throw new NotFoundException(
        `Course offering ${input.courseOfferingId} not found`,
      );
    }
    if (!examSession) {
      throw new NotFoundException(
        `Exam session ${input.examSessionId} not found`,
      );
    }

    const existingDraft = await this.prisma.gradeSheet.findFirst({
      where: {
        courseOfferingId: input.courseOfferingId,
        status: 'draft',
        deletedAt: null,
      },
      include: { rows: true },
      orderBy: { versionNo: 'desc' },
    });

    if (existingDraft) {
      return existingDraft;
    }

    const latestSheet = await this.prisma.gradeSheet.findFirst({
      where: {
        courseOfferingId: input.courseOfferingId,
        deletedAt: null,
      },
      orderBy: { versionNo: 'desc' },
      select: { id: true, versionNo: true, status: true },
    });

    if (latestSheet) {
      throw new ConflictException(
        `Grade sheet for course offering ${input.courseOfferingId} is already '${latestSheet.status}'`,
      );
    }

    return this.prisma.gradeSheet.create({
      data: {
        courseOfferingId: input.courseOfferingId,
        versionNo: 1,
        status: 'draft',
        createdBy: user.id,
      },
      include: { rows: true },
    });
  }

  async saveRows(id: string, input: SaveGradeSheetRowsInput) {
    const sheet = await this.prisma.gradeSheet.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, courseOfferingId: true, status: true },
    });

    if (!sheet) {
      throw new NotFoundException(`Grade sheet ${id} not found`);
    }

    if (sheet.status !== 'draft') {
      throw new ConflictException(
        `Cannot save marks when grade sheet status is '${sheet.status}'`,
      );
    }

    const rows = normalizeRowsInput(input);
    const uniqueStudentIds = Array.from(new Set(rows.map((r) => r.studentId)));

    const enrollments = await this.prisma.studentEnrollment.findMany({
      where: {
        courseOfferingId: sheet.courseOfferingId,
        studentId: { in: uniqueStudentIds },
        deletedAt: null,
      },
      select: { studentId: true },
    });
    const enrolledIds = new Set(enrollments.map((e) => e.studentId));
    const missingIds = uniqueStudentIds.filter((sid) => !enrolledIds.has(sid));
    if (missingIds.length > 0) {
      throw new BadRequestException(
        `Students not enrolled in course offering ${sheet.courseOfferingId}: ${missingIds.join(', ')}`,
      );
    }

    const scale = await this.resolveActiveGradeScale(input.scaleId);

    const savedRows = await this.prisma.$transaction(async (tx) => {
      const results = [];
      for (const row of rows) {
        const resolved = this.resolveGradeForMark(row.rawMark, scale);
        const upserted = await tx.gradeSheetRow.upsert({
          where: {
            gradeSheetId_studentId: {
              gradeSheetId: id,
              studentId: row.studentId,
            },
          },
          update: {
            rawMark: row.rawMark,
            gradeLetter: resolved.gradeLetter,
            gradePoints: resolved.gradePoints,
            scaleId: resolved.scaleId,
          },
          create: {
            gradeSheetId: id,
            studentId: row.studentId,
            rawMark: row.rawMark,
            gradeLetter: resolved.gradeLetter,
            gradePoints: resolved.gradePoints,
            scaleId: resolved.scaleId,
          },
        });
        results.push(upserted);
      }
      return results;
    });

    return {
      gradeSheetId: id,
      scaleId: scale.id,
      rows: savedRows,
    };
  }

  async submitSheet(id: string) {
    const sheet = await this.prisma.gradeSheet.findFirst({
      where: { id, deletedAt: null },
      include: { rows: { select: { id: true } } },
    });

    if (!sheet) {
      throw new NotFoundException(`Grade sheet ${id} not found`);
    }

    if (sheet.status !== 'draft') {
      throw new ConflictException(
        `Grade sheet is already '${sheet.status}' and cannot be submitted`,
      );
    }

    if (sheet.rows.length === 0) {
      throw new BadRequestException('Cannot submit an empty grade sheet');
    }

    return this.prisma.gradeSheet.update({
      where: { id },
      data: { status: 'submitted' },
    });
  }

  async verifySheet(
    id: string,
    user: AuthenticatedUser,
    input: VerifyGradeSheetInput,
  ) {
    const sheet = await this.prisma.gradeSheet.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true },
    });

    if (!sheet) {
      throw new NotFoundException(`Grade sheet ${id} not found`);
    }

    if (sheet.status !== 'submitted') {
      throw new ConflictException(
        `Grade sheet must be in 'submitted' status to verify (current: '${sheet.status}')`,
      );
    }

    const nextStatus = input.decision === 'verified' ? 'verified' : 'draft';

    return this.prisma.$transaction(async (tx) => {
      const verification = await tx.gradeVerification.create({
        data: {
          gradeSheetId: id,
          verifierId: user.id,
          decision: input.decision,
          comment: input.comment ?? null,
        },
      });

      const updatedSheet = await tx.gradeSheet.update({
        where: { id },
        data: { status: nextStatus },
      });

      return { sheet: updatedSheet, verification };
    });
  }

  async approveSheet(
    id: string,
    user: AuthenticatedUser,
    input: ApproveGradeSheetInput,
  ) {
    const sheet = await this.prisma.gradeSheet.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true },
    });

    if (!sheet) {
      throw new NotFoundException(`Grade sheet ${id} not found`);
    }

    if (sheet.status !== 'verified') {
      throw new ConflictException(
        `Grade sheet must be in 'verified' status to approve (current: '${sheet.status}')`,
      );
    }

    const isApproved = input.decision === 'approved';

    return this.prisma.$transaction(async (tx) => {
      const approval = await tx.gradeApproval.create({
        data: {
          gradeSheetId: id,
          approverId: user.id,
          decision: input.decision,
          comment: input.comment ?? null,
        },
      });

      const updatedSheet = await tx.gradeSheet.update({
        where: { id },
        data: isApproved
          ? { status: 'locked', lockedAt: new Date() }
          : { status: 'draft', lockedAt: null },
      });

      return { sheet: updatedSheet, approval };
    });
  }

  async createCorrection(
    id: string,
    user: AuthenticatedUser,
    input: CreateCorrectionInput,
  ) {
    const sheet = await this.prisma.gradeSheet.findFirst({
      where: { id, deletedAt: null },
      include: { rows: true },
    });

    if (!sheet) {
      throw new NotFoundException(`Grade sheet ${id} not found`);
    }

    if (sheet.status !== 'locked' && sheet.status !== 'approved') {
      throw new ConflictException(
        `Post-lock corrections require an approved or locked grade sheet (current: '${sheet.status}')`,
      );
    }

    const correctionRows = normalizeRowsInput(input);
    const scale = await this.resolveActiveGradeScale(input.scaleId);

    const resolvedCorrections = new Map<
      string,
      { rawMark: number; gradeLetter: string; gradePoints: number; scaleId: string }
    >();
    for (const row of correctionRows) {
      const resolved = this.resolveGradeForMark(row.rawMark, scale);
      resolvedCorrections.set(row.studentId, {
        rawMark: row.rawMark,
        ...resolved,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const latestVersion = await tx.gradeSheet.findFirst({
        where: {
          courseOfferingId: sheet.courseOfferingId,
          deletedAt: null,
        },
        orderBy: { versionNo: 'desc' },
        select: { versionNo: true },
      });

      const toVersionNo = (latestVersion?.versionNo ?? sheet.versionNo) + 1;
      const lockedAt = new Date();

      const newSheet = await tx.gradeSheet.create({
        data: {
          courseOfferingId: sheet.courseOfferingId,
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

      for (const existingRow of sheet.rows) {
        mergedByStudent.set(existingRow.studentId, {
          rawMark: Number(existingRow.rawMark),
          gradeLetter: existingRow.gradeLetter,
          gradePoints: Number(existingRow.gradePoints),
          scaleId: existingRow.scaleId,
        });
      }

      for (const [studentId, corrected] of resolvedCorrections.entries()) {
        mergedByStudent.set(studentId, corrected);
      }

      const createdRows = [];
      for (const [studentId, rowData] of mergedByStudent.entries()) {
        const created = await tx.gradeSheetRow.create({
          data: {
            gradeSheetId: newSheet.id,
            studentId,
            rawMark: rowData.rawMark,
            gradeLetter: rowData.gradeLetter,
            gradePoints: rowData.gradePoints,
            scaleId: rowData.scaleId,
          },
        });
        createdRows.push(created);
      }

      const correction = await tx.gradeCorrection.create({
        data: {
          gradeSheetId: newSheet.id,
          fromVersionNo: sheet.versionNo,
          toVersionNo,
          reason: input.reason,
          requestedBy: input.requestedBy ?? user.id,
          approvedBy: user.id,
        },
      });

      return {
        gradeSheet: newSheet,
        correction,
        rows: createdRows,
      };
    });
  }

  async calculateGpa(input: CalculateGpaInput) {
    const [student, semester] = await Promise.all([
      this.prisma.student.findFirst({
        where: { id: input.studentId, deletedAt: null },
        select: { id: true },
      }),
      this.prisma.semester.findFirst({
        where: { id: input.semesterId, deletedAt: null },
        select: { id: true },
      }),
    ]);

    if (!student) {
      throw new NotFoundException(`Student ${input.studentId} not found`);
    }
    if (!semester) {
      throw new NotFoundException(`Semester ${input.semesterId} not found`);
    }

    const scale = await this.resolveActiveGradeScale(input.scaleId);

    const allRows = await this.prisma.gradeSheetRow.findMany({
      where: {
        studentId: input.studentId,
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
                course: {
                  select: { id: true, code: true, credits: true },
                },
              },
            },
          },
        },
      },
      orderBy: [{ gradeSheet: { versionNo: 'desc' } }, { createdAt: 'desc' }],
    });

    // Keep only the latest approved/locked GradeSheet version per courseOffering.
    const latestByCourseOffering = new Map<string, (typeof allRows)[number]>();
    for (const row of allRows) {
      const offeringId = row.gradeSheet.courseOfferingId;
      if (!latestByCourseOffering.has(offeringId)) {
        latestByCourseOffering.set(offeringId, row);
      }
    }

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

      if (row.gradeSheet.courseOffering.semesterId === input.semesterId) {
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
    const totalGradePoints = roundToTwoDecimals(totalWeightedPoints);

    const calculation = await this.prisma.gpaCalculation.create({
      data: {
        studentId: input.studentId,
        semesterId: input.semesterId,
        gpa,
        cgpa,
        gradeScaleId: scale.id,
        totalCredits,
        totalGradePoints,
      },
    });

    return {
      ...calculation,
      semesterCredits,
      coursesCount: latestByCourseOffering.size,
    };
  }
}
