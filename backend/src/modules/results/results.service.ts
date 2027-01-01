import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ListMyResultsQuery,
  ListSessionResultsQuery,
  PublishResultsInput,
} from './results.schemas';

export interface ChecklistItemResult {
  itemCode: string;
  passed: boolean;
  detail: string;
}

interface SessionOfferingSnapshot {
  courseOfferingId: string;
  semesterId: string;
  credits: number;
  courseCode: string;
  courseTitle: string;
  latestSheet: {
    id: string;
    versionNo: number;
    status: string;
    rows: Array<{
      studentId: string;
      gradeLetter: string;
      gradePoints: unknown;
    }>;
  } | null;
}

@Injectable()
export class ResultsService {
  constructor(private readonly prisma: PrismaService) {}

  private async evaluateChecklist(examSessionId: string) {
    const examSession = await this.prisma.examSession.findFirst({
      where: { id: examSessionId, deletedAt: null },
      select: { id: true, name: true, status: true },
    });

    if (!examSession) {
      throw new NotFoundException(`Exam session ${examSessionId} not found`);
    }

    const schedules = await this.prisma.examSchedule.findMany({
      where: { examSessionId, deletedAt: null },
      include: {
        courseOffering: {
          select: {
            id: true,
            semesterId: true,
            course: {
              select: { id: true, code: true, title: true, credits: true },
            },
          },
        },
      },
    });

    const offeringsById = new Map<
      string,
      {
        courseOfferingId: string;
        semesterId: string;
        credits: number;
        courseCode: string;
        courseTitle: string;
      }
    >();

    for (const schedule of schedules) {
      if (!offeringsById.has(schedule.courseOfferingId)) {
        offeringsById.set(schedule.courseOfferingId, {
          courseOfferingId: schedule.courseOfferingId,
          semesterId: schedule.courseOffering.semesterId,
          credits: schedule.courseOffering.course.credits,
          courseCode: schedule.courseOffering.course.code,
          courseTitle: schedule.courseOffering.course.title,
        });
      }
    }

    const offeringIds = Array.from(offeringsById.keys());
    const semesterIds = Array.from(
      new Set(Array.from(offeringsById.values()).map((o) => o.semesterId)),
    );

    const offeringSnapshots: SessionOfferingSnapshot[] = [];
    const unapprovedCourseOfferings: string[] = [];
    const studentSemesterPairs = new Map<string, { studentId: string; semesterId: string }>();

    for (const offering of offeringsById.values()) {
      const latestSheet = await this.prisma.gradeSheet.findFirst({
        where: { courseOfferingId: offering.courseOfferingId, deletedAt: null },
        orderBy: { versionNo: 'desc' },
        include: {
          rows: {
            select: {
              studentId: true,
              gradeLetter: true,
              gradePoints: true,
            },
          },
        },
      });

      const isSheetReady =
        latestSheet !== null &&
        (latestSheet.status === 'approved' || latestSheet.status === 'locked') &&
        latestSheet.rows.length > 0;

      if (!isSheetReady) {
        unapprovedCourseOfferings.push(offering.courseOfferingId);
      } else {
        for (const row of latestSheet.rows) {
          studentSemesterPairs.set(`${row.studentId}:${offering.semesterId}`, {
            studentId: row.studentId,
            semesterId: offering.semesterId,
          });
        }
      }

      offeringSnapshots.push({
        ...offering,
        latestSheet: latestSheet
          ? {
              id: latestSheet.id,
              versionNo: latestSheet.versionNo,
              status: latestSheet.status,
              rows: latestSheet.rows,
            }
          : null,
      });
    }

    const requiredPairs = Array.from(studentSemesterPairs.values());
    const missingGpaStudents: Array<{ studentId: string; semesterId: string }> = [];

    if (requiredPairs.length > 0) {
      const uniqueStudentIds = Array.from(new Set(requiredPairs.map((p) => p.studentId)));
      const gpaRecords = await this.prisma.gpaCalculation.findMany({
        where: {
          studentId: { in: uniqueStudentIds },
          semesterId: { in: semesterIds },
        },
        select: { studentId: true, semesterId: true },
      });

      const calculatedKeys = new Set(
        gpaRecords.map((g) => `${g.studentId}:${g.semesterId}`),
      );

      for (const pair of requiredPairs) {
        if (!calculatedKeys.has(`${pair.studentId}:${pair.semesterId}`)) {
          missingGpaStudents.push(pair);
        }
      }
    }

    const hasSchedules = offeringIds.length > 0;
    const allSheetsApprovedOrLocked =
      hasSchedules && unapprovedCourseOfferings.length === 0;
    const allGpaCalculated =
      hasSchedules && requiredPairs.length > 0 && missingGpaStudents.length === 0;

    const items: ChecklistItemResult[] = [
      {
        itemCode: 'EXAM_SCHEDULES_PRESENT',
        passed: hasSchedules,
        detail: hasSchedules
          ? `${offeringIds.length} course offering(s) scheduled`
          : 'No exam schedules found for this exam session',
      },
      {
        itemCode: 'GRADE_SHEETS_APPROVED_OR_LOCKED',
        passed: allSheetsApprovedOrLocked,
        detail: allSheetsApprovedOrLocked
          ? 'All course offerings have approved or locked grade sheets with rows'
          : `${unapprovedCourseOfferings.length} course offering(s) lack approved/locked grade sheets`,
      },
      {
        itemCode: 'GPA_CALCULATED',
        passed: allGpaCalculated,
        detail: allGpaCalculated
          ? `GPA calculated for all ${requiredPairs.length} student-semester record(s)`
          : `${missingGpaStudents.length} student-semester record(s) missing GPA calculation`,
      },
    ];

    const passed = items.every((item) => item.passed);

    return {
      examSessionId,
      examSession,
      semesterIds,
      passed,
      items,
      summary: {
        totalCourseOfferings: offeringIds.length,
        approvedOrLockedCount: offeringIds.length - unapprovedCourseOfferings.length,
        unapprovedCourseOfferings,
        totalStudents: requiredPairs.length,
        gpaCalculatedCount: requiredPairs.length - missingGpaStudents.length,
        missingGpaStudents,
      },
      offeringSnapshots,
    };
  }

  async getChecklist(examSessionId: string) {
    const evaluated = await this.evaluateChecklist(examSessionId);
    const { offeringSnapshots: _snapshots, ...checklist } = evaluated;
    return checklist;
  }

  async publishResults(user: AuthenticatedUser, input: PublishResultsInput) {
    const evaluated = await this.evaluateChecklist(input.examSessionId);

    if (!evaluated.passed) {
      throw new ConflictException({
        message: 'Publication checklist failed; cannot publish results',
        checklist: {
          examSessionId: evaluated.examSessionId,
          passed: evaluated.passed,
          items: evaluated.items,
          summary: evaluated.summary,
        },
      });
    }

    const targetSemesterId =
      input.semesterId ??
      (evaluated.semesterIds.length === 1 ? evaluated.semesterIds[0] : undefined);

    if (!targetSemesterId) {
      throw new BadRequestException(
        'semesterId is required when exam session spans multiple semesters',
      );
    }

    if (!evaluated.semesterIds.includes(targetSemesterId)) {
      throw new BadRequestException(
        `Semester ${targetSemesterId} is not part of exam session ${input.examSessionId}`,
      );
    }

    const targetOfferings = evaluated.offeringSnapshots.filter(
      (o) => o.semesterId === targetSemesterId && o.latestSheet !== null,
    );

    const checklistSnapshot = {
      examSessionId: evaluated.examSessionId,
      semesterId: targetSemesterId,
      passed: evaluated.passed,
      items: evaluated.items,
      summary: evaluated.summary,
    };

    return this.prisma.$transaction(async (tx) => {
      const publication = await tx.resultPublication.create({
        data: {
          semesterId: targetSemesterId,
          publishedBy: user.id,
          checklistSnapshot: checklistSnapshot as object,
          checklistItems: {
            create: evaluated.items.map((item) => ({
              itemCode: item.itemCode,
              passed: item.passed,
            })),
          },
        },
        include: {
          checklistItems: true,
        },
      });

      const publishedAt = publication.publishedAt ?? new Date();
      const publishedResults = [];

      for (const offering of targetOfferings) {
        const sheet = offering.latestSheet!;
        for (const row of sheet.rows) {
          const result = await tx.result.upsert({
            where: {
              studentId_courseOfferingId_gradeSheetId: {
                studentId: row.studentId,
                courseOfferingId: offering.courseOfferingId,
                gradeSheetId: sheet.id,
              },
            },
            update: {
              gradeLetter: row.gradeLetter,
              gradePoints: Number(row.gradePoints),
              credits: offering.credits,
              publishedAt,
              deletedAt: null,
            },
            create: {
              studentId: row.studentId,
              courseOfferingId: offering.courseOfferingId,
              gradeSheetId: sheet.id,
              gradeLetter: row.gradeLetter,
              gradePoints: Number(row.gradePoints),
              credits: offering.credits,
              publishedAt,
            },
          });
          publishedResults.push(result);
        }
      }

      return {
        publication,
        publishedCount: publishedResults.length,
        results: publishedResults,
      };
    });
  }

  async getMyResults(user: AuthenticatedUser, query: ListMyResultsQuery) {
    const student = await this.prisma.student.findFirst({
      where: { userId: user.id, deletedAt: null },
      select: {
        id: true,
        registrationNo: true,
        currentYear: true,
        status: true,
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found for current user');
    }

    const where = {
      studentId: student.id,
      deletedAt: null,
      ...(query.semesterId
        ? { courseOffering: { semesterId: query.semesterId } }
        : {}),
    };

    const skip = (query.page - 1) * query.pageSize;

    const [items, total, gpaCalculations] = await Promise.all([
      this.prisma.result.findMany({
        where,
        include: {
          courseOffering: {
            select: {
              id: true,
              semesterId: true,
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
            },
          },
          gradeSheet: {
            select: { id: true, versionNo: true, status: true },
          },
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.pageSize,
      }),
      this.prisma.result.count({ where }),
      this.prisma.gpaCalculation.findMany({
        where: {
          studentId: student.id,
          ...(query.semesterId ? { semesterId: query.semesterId } : {}),
        },
        orderBy: { calculatedAt: 'desc' },
      }),
    ]);

    const latestBySemester = new Map<string, (typeof gpaCalculations)[number]>();
    for (const calc of gpaCalculations) {
      if (!latestBySemester.has(calc.semesterId)) {
        latestBySemester.set(calc.semesterId, calc);
      }
    }

    const latestCalc = gpaCalculations[0] ?? null;

    return {
      student,
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize) || 1,
      },
      gpa: {
        latestCgpa: latestCalc ? Number(latestCalc.cgpa) : null,
        totalCredits: latestCalc ? latestCalc.totalCredits : 0,
        semesters: Array.from(latestBySemester.values()).map((c) => ({
          semesterId: c.semesterId,
          gpa: Number(c.gpa),
          cgpa: Number(c.cgpa),
          totalCredits: c.totalCredits,
          calculatedAt: c.calculatedAt,
        })),
      },
    };
  }

  async getSessionResults(
    examSessionId: string,
    query: ListSessionResultsQuery,
  ) {
    const examSession = await this.prisma.examSession.findFirst({
      where: { id: examSessionId, deletedAt: null },
      select: { id: true, name: true, status: true },
    });

    if (!examSession) {
      throw new NotFoundException(`Exam session ${examSessionId} not found`);
    }

    const schedules = await this.prisma.examSchedule.findMany({
      where: { examSessionId, deletedAt: null },
      select: {
        courseOfferingId: true,
        courseOffering: { select: { semesterId: true } },
      },
    });

    const offeringIds = Array.from(
      new Set(schedules.map((s) => s.courseOfferingId)),
    );
    const semesterIds = Array.from(
      new Set(schedules.map((s) => s.courseOffering.semesterId)),
    );

    const filteredOfferingIds = query.courseOfferingId
      ? offeringIds.filter((id) => id === query.courseOfferingId)
      : offeringIds;

    const skip = (query.page - 1) * query.pageSize;

    const where = {
      deletedAt: null,
      courseOfferingId: { in: filteredOfferingIds },
    };

    const [items, total, publications] = await Promise.all([
      filteredOfferingIds.length > 0
        ? this.prisma.result.findMany({
            where,
            include: {
              student: {
                select: {
                  id: true,
                  registrationNo: true,
                  user: { select: { id: true, fullName: true, email: true } },
                },
              },
              courseOffering: {
                select: {
                  id: true,
                  semesterId: true,
                  course: {
                    select: { id: true, code: true, title: true, credits: true },
                  },
                },
              },
              gradeSheet: {
                select: { id: true, versionNo: true, status: true },
              },
            },
            orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
            skip,
            take: query.pageSize,
          })
        : Promise.resolve([]),
      filteredOfferingIds.length > 0
        ? this.prisma.result.count({ where })
        : Promise.resolve(0),
      semesterIds.length > 0
        ? this.prisma.resultPublication.findMany({
            where: { semesterId: { in: semesterIds } },
            orderBy: { publishedAt: 'desc' },
          })
        : Promise.resolve([]),
    ]);

    return {
      examSession,
      publications,
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize) || 1,
      },
    };
  }
}
