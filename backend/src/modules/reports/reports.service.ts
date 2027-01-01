import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AttendanceSummaryQuery,
  ExamSummaryQuery,
  ExportCsvQuery,
} from './reports.schemas';

function isPassGrade(gradeLetter: string, gradePoints: unknown): boolean {
  return gradeLetter.trim().toUpperCase() !== 'F' && Number(gradePoints) > 0;
}

function roundTwo(value: number): number {
  return Number(value.toFixed(2));
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `${lines.join('\r\n')}\r\n`;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [students, activeSessions, pendingApprovals, openAppeals, results] =
      await Promise.all([
        this.prisma.student.count({
          where: { deletedAt: null, status: 'active' },
        }),
        this.prisma.examSession.count({
          where: { deletedAt: null, status: 'open' },
        }),
        this.prisma.gradeSheet.count({
          where: { deletedAt: null, status: { in: ['submitted', 'verified'] } },
        }),
        this.prisma.resultAppeal.count({
          where: {
            deletedAt: null,
            status: { in: ['submitted', 'under_review', 'info_requested'] },
          },
        }),
        this.prisma.result.findMany({
          where: { deletedAt: null },
          select: { gradeLetter: true, gradePoints: true },
        }),
      ]);

    const totalResults = results.length;
    const passedResults = results.filter((r) =>
      isPassGrade(r.gradeLetter, r.gradePoints),
    ).length;
    const passRate =
      totalResults > 0 ? roundTwo((passedResults / totalResults) * 100) : 0;

    return {
      students,
      activeSessions,
      pendingApprovals,
      openAppeals,
      passRate,
      totalResults,
    };
  }

  async getExamSummary(query: ExamSummaryQuery) {
    const { examSessionId, courseOfferingId, semesterId } = query;

    const gradeSheetFilter: Record<string, unknown> = {
      deletedAt: null,
    };
    if (courseOfferingId) {
      gradeSheetFilter.courseOfferingId = courseOfferingId;
    }

    const courseOfferingFilter: Record<string, unknown> = {};
    if (semesterId) {
      courseOfferingFilter.semesterId = semesterId;
    }
    if (examSessionId) {
      courseOfferingFilter.examSchedules = {
        some: { examSessionId, deletedAt: null },
      };
    }
    if (Object.keys(courseOfferingFilter).length > 0) {
      gradeSheetFilter.courseOffering = courseOfferingFilter;
    }

    const rows = await this.prisma.gradeSheetRow.findMany({
      where: {
        gradeSheet: gradeSheetFilter,
      },
      select: {
        rawMark: true,
        gradeLetter: true,
        gradePoints: true,
      },
    });

    const total = rows.length;
    let passed = 0;
    let markSum = 0;
    const distributionMap = new Map<string, number>();

    for (const row of rows) {
      if (isPassGrade(row.gradeLetter, row.gradePoints)) {
        passed += 1;
      }
      markSum += Number(row.rawMark);
      const letter = row.gradeLetter.trim();
      distributionMap.set(letter, (distributionMap.get(letter) ?? 0) + 1);
    }

    const failed = total - passed;
    const passRate = total > 0 ? roundTwo((passed / total) * 100) : 0;
    const averageMark = total > 0 ? roundTwo(markSum / total) : 0;

    const gradeDistribution = Array.from(distributionMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([gradeLetter, count]) => ({
        gradeLetter,
        count,
        percentage: total > 0 ? roundTwo((count / total) * 100) : 0,
      }));

    return {
      total,
      passed,
      failed,
      passRate,
      averageMark,
      gradeDistribution,
    };
  }

  async getAttendanceSummary(query: AttendanceSummaryQuery) {
    const { examSessionId, examScheduleId } = query;

    const where: Record<string, unknown> = { deletedAt: null };
    if (examScheduleId) {
      where.examScheduleId = examScheduleId;
    }
    if (examSessionId) {
      where.examSchedule = { examSessionId, deletedAt: null };
    }

    const records = await this.prisma.examAttendance.findMany({
      where,
      include: {
        examSchedule: {
          select: {
            id: true,
            examSessionId: true,
            startsAt: true,
            courseOffering: {
              select: {
                id: true,
                course: {
                  select: { code: true, title: true },
                },
              },
            },
          },
        },
      },
    });

    const totalRecorded = records.length;
    let presentCount = 0;

    const scheduleMap = new Map<
      string,
      {
        examScheduleId: string;
        courseCode: string;
        courseTitle: string;
        startsAt: Date | null;
        total: number;
        present: number;
      }
    >();

    for (const rec of records) {
      if (rec.present) {
        presentCount += 1;
      }
      const existing = scheduleMap.get(rec.examScheduleId);
      if (existing) {
        existing.total += 1;
        if (rec.present) existing.present += 1;
      } else {
        scheduleMap.set(rec.examScheduleId, {
          examScheduleId: rec.examScheduleId,
          courseCode: rec.examSchedule?.courseOffering?.course?.code ?? 'UNKNOWN',
          courseTitle:
            rec.examSchedule?.courseOffering?.course?.title ?? 'Unknown Course',
          startsAt: rec.examSchedule?.startsAt ?? null,
          total: 1,
          present: rec.present ? 1 : 0,
        });
      }
    }

    const absentCount = totalRecorded - presentCount;
    const attendanceRate =
      totalRecorded > 0 ? roundTwo((presentCount / totalRecorded) * 100) : 0;

    const bySchedule = Array.from(scheduleMap.values()).map((item) => ({
      examScheduleId: item.examScheduleId,
      courseCode: item.courseCode,
      courseTitle: item.courseTitle,
      startsAt: item.startsAt,
      total: item.total,
      present: item.present,
      absent: item.total - item.present,
      attendanceRate:
        item.total > 0 ? roundTwo((item.present / item.total) * 100) : 0,
    }));

    return {
      totalRecorded,
      presentCount,
      absentCount,
      attendanceRate,
      bySchedule,
    };
  }

  async exportCsv(query: ExportCsvQuery): Promise<string> {
    if (query.type === 'attendance-summary') {
      const summary = await this.getAttendanceSummary({
        examSessionId: query.examSessionId,
        examScheduleId: query.examScheduleId,
      });
      return toCsv(
        [
          'ExamScheduleId',
          'CourseCode',
          'CourseTitle',
          'TotalRecorded',
          'Present',
          'Absent',
          'AttendanceRate(%)',
        ],
        summary.bySchedule.map((row) => [
          row.examScheduleId,
          row.courseCode,
          row.courseTitle,
          row.total,
          row.present,
          row.absent,
          row.attendanceRate,
        ]),
      );
    }

    const summary = await this.getExamSummary({
      examSessionId: query.examSessionId,
      courseOfferingId: query.courseOfferingId,
      semesterId: query.semesterId,
    });
    return toCsv(
      ['GradeLetter', 'Count', 'Percentage(%)'],
      summary.gradeDistribution.map((row) => [
        row.gradeLetter,
        row.count,
        row.percentage,
      ]),
    );
  }
}
