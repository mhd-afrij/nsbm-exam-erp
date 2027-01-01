import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthenticatedUser } from '../../common/decorators/require-permission.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AttendanceSummaryQuery,
  DashboardAnalyticsQuery,
  DrillDownQuery,
  ExamSummaryQuery,
  ExportCsvQuery,
} from './reports.schemas';

function isPassGrade(gradeLetter: string, gradePoints: unknown): boolean {
  return gradeLetter.trim().toUpperCase() !== 'F' && Number(gradePoints) > 0;
}

function roundTwo(value: number): number {
  return Number(value.toFixed(2));
}

function escapeCsvCell(
  value: string | number | boolean | null | undefined,
): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): string {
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

  private assertFacultyAccess(
    user: AuthenticatedUser | undefined,
    facultyId?: string,
  ): void {
    if (
      user?.allFacultiesAccess === false &&
      facultyId &&
      !(user.authorizedFaculties ?? []).some((f) => f.id === facultyId)
    ) {
      throw new ForbiddenException(
        'Access to the requested faculty is not authorized',
      );
    }
  }

  async getFilterOptions(user?: AuthenticatedUser) {
    const [
      academicYears,
      semesters,
      faculties,
      departments,
      programmes,
      courses,
    ] = await Promise.all([
      this.prisma.academicYear.findMany({
        where: { deletedAt: null },
        orderBy: { startDate: 'desc' },
        select: { id: true, yearLabel: true },
      }),
      this.prisma.semester.findMany({
        where: { deletedAt: null },
        orderBy: [{ academicYear: { startDate: 'desc' } }, { semesterNumber: 'asc' }],
        select: {
          id: true,
          semesterNumber: true,
          academicYearId: true,
          academicYear: { select: { yearLabel: true } },
        },
      }),
      this.prisma.faculty.findMany({
        where: { deletedAt: null },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.department.findMany({
        where: { deletedAt: null },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, code: true, facultyId: true },
      }),
      this.prisma.programme.findMany({
        where: { deletedAt: null },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          code: true,
          degreeType: true,
          departmentId: true,
        },
      }),
      this.prisma.course.findMany({
        where: { deletedAt: null },
        orderBy: { code: 'asc' },
        select: { id: true, code: true, title: true, departmentId: true },
      }),
    ]);

    return {
      academicYears,
      semesters: semesters.map((s) => ({
        id: s.id,
        label: `${s.academicYear.yearLabel} · Semester ${s.semesterNumber}`,
        academicYearId: s.academicYearId,
        semesterNumber: s.semesterNumber,
      })),
      faculties:
        user?.allFacultiesAccess === false && user.authorizedFaculties
          ? faculties.filter((f) =>
              user.authorizedFaculties!.some((af) => af.id === f.id),
            )
          : faculties,
      departments,
      programmes,
      courses,
      examTypes: ['final', 'midterm', 'practical', 'resit'],
      gradeCategories: ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'],
      registrationStatuses: ['pending', 'approved', 'rejected', 'cancelled'],
      appealStatuses: ['submitted', 'under_review', 'info_requested', 'approved', 'rejected'],
    };
  }

  async getDashboardAnalytics(
    user: AuthenticatedUser,
    query: DashboardAnalyticsQuery,
  ) {
    this.assertFacultyAccess(user, query.facultyId);
    const activeRole = query.roleView || user.roles[0] || 'ADMIN';
    const now = new Date();

    const studentWhere: Record<string, unknown> = { deletedAt: null };
    if (query.programmeId) {
      studentWhere.programmeId = query.programmeId;
    } else if (query.departmentId) {
      studentWhere.programme = { departmentId: query.departmentId };
    } else if (query.facultyId) {
      studentWhere.programme = { department: { facultyId: query.facultyId } };
    }
    if (query.batch) {
      const yr = Number(query.batch);
      if (!Number.isNaN(yr)) studentWhere.intakeYear = yr;
    }

    const courseOfferingWhere: Record<string, unknown> = { deletedAt: null };
    if (query.semesterId) {
      courseOfferingWhere.semesterId = query.semesterId;
    } else if (query.academicYearId) {
      courseOfferingWhere.semester = { academicYearId: query.academicYearId };
    }
    if (query.courseId) {
      courseOfferingWhere.courseId = query.courseId;
    } else if (query.departmentId) {
      courseOfferingWhere.course = { departmentId: query.departmentId };
    } else if (query.facultyId) {
      courseOfferingWhere.course = { department: { facultyId: query.facultyId } };
    }

    if (activeRole === 'STUDENT') {
      const ownStudent = await this.prisma.student.findFirst({
        where: { userId: user.id, deletedAt: null },
        select: { id: true },
      });
      if (ownStudent) {
        studentWhere.id = ownStudent.id;
      }
    }

    const scheduleWhere: Record<string, unknown> = {
      deletedAt: null,
      courseOffering: courseOfferingWhere,
    };
    if (query.dateFrom || query.dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (query.dateFrom) dateFilter.gte = new Date(query.dateFrom);
      if (query.dateTo) dateFilter.lte = new Date(query.dateTo);
      scheduleWhere.startsAt = dateFilter;
    }

    const registrationWhere: Record<string, unknown> = {
      deletedAt: null,
      student: studentWhere,
      examSchedule: scheduleWhere,
    };
    if (query.registrationStatus) {
      registrationWhere.status = query.registrationStatus;
    }

    const appealWhere: Record<string, unknown> = { deletedAt: null };
    if (query.appealStatus) {
      appealWhere.status = query.appealStatus;
    }

    const [
      totalStudents,
      registrations,
      schedules,
      papers,
      gradeSheets,
      results,
      appeals,
      gpaRows,
      attendanceRows,
      halls,
      hallAllocations,
      faculties,
      departments,
      auditLogs,
      activeUsers,
      totalAuditLogs,
    ] = await Promise.all([
      this.prisma.student.count({ where: studentWhere }),
      this.prisma.examRegistration.findMany({
        where: registrationWhere,
        select: { id: true, status: true, studentId: true, createdAt: true },
      }),
      this.prisma.examSchedule.findMany({
        where: scheduleWhere,
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          status: true,
          courseOffering: {
            select: {
              course: {
                select: {
                  code: true,
                  title: true,
                  department: { select: { id: true, name: true, facultyId: true } },
                },
              },
              semester: {
                select: {
                  id: true,
                  semesterNumber: true,
                  academicYear: { select: { yearLabel: true } },
                },
              },
            },
          },
          hallAllocations: {
            where: { deletedAt: null },
            select: {
              allocatedCapacity: true,
              hall: { select: { name: true, building: true } },
            },
          },
          _count: { select: { examRegistrations: true } },
        },
      }),
      this.prisma.questionPaper.findMany({
        where: { deletedAt: null, courseOffering: courseOfferingWhere },
        select: { id: true, status: true, createdAt: true },
      }),
      this.prisma.gradeSheet.findMany({
        where: { deletedAt: null, courseOffering: courseOfferingWhere },
        select: {
          id: true,
          status: true,
          courseOffering: {
            select: {
              course: {
                select: {
                  code: true,
                  departmentId: true,
                  department: { select: { name: true, facultyId: true } },
                },
              },
            },
          },
          rows: {
            select: { rawMark: true, gradeLetter: true, gradePoints: true },
          },
        },
      }),
      this.prisma.result.findMany({
        where: {
          deletedAt: null,
          student: studentWhere,
          ...(query.gradeCategory ? { gradeLetter: query.gradeCategory } : {}),
        },
        select: {
          id: true,
          gradeLetter: true,
          gradePoints: true,
          publishedAt: true,
          student: {
            select: {
              programme: {
                select: {
                  department: {
                    select: { id: true, name: true, facultyId: true },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.resultAppeal.findMany({
        where: appealWhere,
        select: { id: true, status: true, createdAt: true, updatedAt: true },
      }),
      this.prisma.gpaCalculation.findMany({
        where: { student: studentWhere },
        select: {
          gpa: true,
          cgpa: true,
          semester: {
            select: {
              semesterNumber: true,
              academicYear: { select: { yearLabel: true } },
            },
          },
          student: {
            select: {
              programme: {
                select: {
                  department: { select: { id: true, facultyId: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.examAttendance.findMany({
        where: { deletedAt: null, examSchedule: scheduleWhere },
        select: {
          present: true,
          examSchedule: {
            select: {
              courseOffering: {
                select: {
                  course: {
                    select: {
                      code: true,
                      department: { select: { facultyId: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.hall.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, building: true, capacity: true },
      }),
      this.prisma.hallAllocation.findMany({
        where: { deletedAt: null, examSchedule: scheduleWhere },
        select: { hallId: true, allocatedCapacity: true },
      }),
      this.prisma.faculty.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.department.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, facultyId: true },
      }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          id: true,
          action: true,
          entityType: true,
          createdAt: true,
          actor: { select: { fullName: true, email: true } },
        },
      }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'active' } }),
      this.prisma.auditLog.count(),
    ]);

    const registeredStudentIds = new Set(
      registrations.filter((r) => r.status !== 'cancelled').map((r) => r.studentId),
    );
    const pendingRegistrations = registrations.filter((r) => r.status === 'pending').length;
    const approvedRegistrations = registrations.filter((r) => r.status === 'approved').length;
    const rejectedRegistrations = registrations.filter((r) => r.status === 'rejected').length;
    const registeredStudents = registeredStudentIds.size;
    const ineligibleStudents = rejectedRegistrations;
    const eligibleStudents = Math.max(0, totalStudents - ineligibleStudents);

    const upcomingExamsList = schedules.filter((s) => s.startsAt >= now);
    const completedExams = schedules.filter(
      (s) => s.status === 'completed' || s.endsAt < now,
    ).length;

    const papersPendingApproval = papers.filter((p) =>
      ['submitted', 'under_review', 'changes_requested'].includes(p.status),
    ).length;

    const pendingGradeSheets = gradeSheets.filter((g) =>
      ['draft', 'submitted', 'verified'].includes(g.status),
    ).length;
    const approvedGrades = gradeSheets
      .filter((g) => ['approved', 'locked'].includes(g.status))
      .reduce((sum, g) => sum + g.rows.length, 0);

    const publishedResults = results.length;
    const pendingAppeals = appeals.filter((a) =>
      ['submitted', 'under_review', 'info_requested'].includes(a.status),
    ).length;

    const avgGpa =
      gpaRows.length > 0
        ? roundTwo(gpaRows.reduce((s, r) => s + Number(r.gpa), 0) / gpaRows.length)
        : 0;
    const avgCgpa =
      gpaRows.length > 0
        ? roundTwo(gpaRows.reduce((s, r) => s + Number(r.cgpa), 0) / gpaRows.length)
        : 0;

    const passedResults = results.filter((r) =>
      isPassGrade(r.gradeLetter, r.gradePoints),
    ).length;
    const passRate =
      publishedResults > 0 ? roundTwo((passedResults / publishedResults) * 100) : 0;

    const presentAttendance = attendanceRows.filter((a) => a.present).length;
    const attendanceRate =
      attendanceRows.length > 0
        ? roundTwo((presentAttendance / attendanceRows.length) * 100)
        : 0;

    const totalHallCapacity = halls.reduce((s, h) => s + h.capacity, 0);
    const totalAllocatedCapacity = hallAllocations.reduce(
      (s, a) => s + a.allocatedCapacity,
      0,
    );
    const hallUtilizationRate =
      totalHallCapacity > 0
        ? roundTwo(Math.min(100, (totalAllocatedCapacity / totalHallCapacity) * 100))
        : 0;

    // Grade Distribution
    const gradeOrder = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];
    const gradeMap = new Map<string, { count: number; pointsSum: number }>();
    const allGradeRows =
      results.length > 0
        ? results.map((r) => ({ gradeLetter: r.gradeLetter, gradePoints: Number(r.gradePoints) }))
        : gradeSheets.flatMap((g) =>
            g.rows.map((r) => ({ gradeLetter: r.gradeLetter, gradePoints: Number(r.gradePoints) })),
          );

    for (const row of allGradeRows) {
      const letter = row.gradeLetter.trim();
      const prev = gradeMap.get(letter) ?? { count: 0, pointsSum: 0 };
      prev.count += 1;
      prev.pointsSum += row.gradePoints;
      gradeMap.set(letter, prev);
    }

    const totalGradeEntries = allGradeRows.length;
    const gradeDistribution = Array.from(gradeMap.entries())
      .sort(([a], [b]) => {
        const ia = gradeOrder.indexOf(a);
        const ib = gradeOrder.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      })
      .map(([grade, info]) => ({
        grade,
        count: info.count,
        percentage:
          totalGradeEntries > 0 ? roundTwo((info.count / totalGradeEntries) * 100) : 0,
        gpaPoints: info.count > 0 ? roundTwo(info.pointsSum / info.count) : 0,
      }));

    // Faculty performance
    const facultyPerformance = faculties.map((f) => {
      const fResults = results.filter(
        (r) => r.student.programme?.department.facultyId === f.id,
      );
      const fPassed = fResults.filter((r) => isPassGrade(r.gradeLetter, r.gradePoints)).length;
      const fGpa = gpaRows.filter(
        (g) => g.student.programme?.department.facultyId === f.id,
      );
      const fAtt = attendanceRows.filter(
        (a) => a.examSchedule?.courseOffering?.course?.department?.facultyId === f.id,
      );
      const fAttPresent = fAtt.filter((a) => a.present).length;

      return {
        facultyId: f.id,
        facultyName: f.name,
        code: f.code,
        resultsCount: fResults.length,
        avgGpa:
          fGpa.length > 0
            ? roundTwo(fGpa.reduce((s, x) => s + Number(x.gpa), 0) / fGpa.length)
            : 0,
        passRate:
          fResults.length > 0 ? roundTwo((fPassed / fResults.length) * 100) : 0,
        attendanceRate:
          fAtt.length > 0 ? roundTwo((fAttPresent / fAtt.length) * 100) : 0,
      };
    });

    // Department performance
    const departmentPerformance = departments.map((d) => {
      const dRows = gradeSheets
        .filter((g) => g.courseOffering.course.departmentId === d.id)
        .flatMap((g) => g.rows);
      const dPassed = dRows.filter((r) => isPassGrade(r.gradeLetter, r.gradePoints)).length;
      return {
        departmentId: d.id,
        departmentName: d.name,
        facultyId: d.facultyId,
        rowsCount: dRows.length,
        avgMark:
          dRows.length > 0
            ? roundTwo(dRows.reduce((s, r) => s + Number(r.rawMark), 0) / dRows.length)
            : 0,
        passRate: dRows.length > 0 ? roundTwo((dPassed / dRows.length) * 100) : 0,
      };
    });

    // Semester trends
    const semesterMap = new Map<
      string,
      { semester: string; gpaSum: number; gpaCount: number; exams: number }
    >();
    for (const g of gpaRows) {
      const label = `${g.semester.academicYear.yearLabel} S${g.semester.semesterNumber}`;
      const prev = semesterMap.get(label) ?? {
        semester: label,
        gpaSum: 0,
        gpaCount: 0,
        exams: 0,
      };
      prev.gpaSum += Number(g.gpa);
      prev.gpaCount += 1;
      semesterMap.set(label, prev);
    }
    for (const s of schedules) {
      const label = `${s.courseOffering.semester.academicYear.yearLabel} S${s.courseOffering.semester.semesterNumber}`;
      const prev = semesterMap.get(label) ?? {
        semester: label,
        gpaSum: 0,
        gpaCount: 0,
        exams: 0,
      };
      prev.exams += 1;
      semesterMap.set(label, prev);
    }
    const semesterTrends = Array.from(semesterMap.values()).map((s) => ({
      semester: s.semester,
      avgGpa: s.gpaCount > 0 ? roundTwo(s.gpaSum / s.gpaCount) : 0,
      exams: s.exams,
      records: s.gpaCount,
    }));

    // Pipelines
    const paperStatuses = [
      'draft',
      'submitted',
      'under_review',
      'changes_requested',
      'approved',
      'print_authorised',
    ];
    const paperPipeline = paperStatuses.map((status) => ({
      status,
      count: papers.filter((p) => p.status === status).length,
    }));

    const gradeStatuses = ['draft', 'submitted', 'verified', 'approved', 'locked'];
    const gradePipeline = gradeStatuses.map((status) => ({
      status,
      count: gradeSheets.filter((g) => g.status === status).length,
    }));

    const registrationFunnel = [
      { stage: 'Total Students', count: totalStudents },
      { stage: 'Eligible', count: eligibleStudents },
      { stage: 'Registered', count: registeredStudents },
      { stage: 'Approved', count: approvedRegistrations },
      { stage: 'Attended', count: presentAttendance },
    ];

    // Hall utilization breakdown
    const allocByHall = new Map<string, number>();
    for (const a of hallAllocations) {
      allocByHall.set(a.hallId, (allocByHall.get(a.hallId) ?? 0) + a.allocatedCapacity);
    }
    const hallUtilization = halls.map((h) => {
      const cap = h.capacity;
      const allocated = allocByHall.get(h.id) ?? 0;
      return {
        hallId: h.id,
        hallName: h.name,
        building: h.building,
        capacity: cap,
        allocated,
        utilizationPercent: cap > 0 ? roundTwo(Math.min(100, (allocated / cap) * 100)) : 0,
      };
    });

    // Course attendance vs marks (scatter/bubble)
    const courseAttMap = new Map<string, { total: number; present: number }>();
    for (const a of attendanceRows) {
      const code = a.examSchedule?.courseOffering?.course?.code ?? 'UNKNOWN';
      const prev = courseAttMap.get(code) ?? { total: 0, present: 0 };
      prev.total += 1;
      if (a.present) prev.present += 1;
      courseAttMap.set(code, prev);
    }
    const courseMarksMap = new Map<
      string,
      { markSum: number; count: number; passed: number }
    >();
    for (const gs of gradeSheets) {
      const code = gs.courseOffering.course.code;
      const prev = courseMarksMap.get(code) ?? { markSum: 0, count: 0, passed: 0 };
      for (const r of gs.rows) {
        prev.markSum += Number(r.rawMark);
        prev.count += 1;
        if (isPassGrade(r.gradeLetter, r.gradePoints)) prev.passed += 1;
      }
      courseMarksMap.set(code, prev);
    }
    const allCourseCodes = new Set([
      ...courseAttMap.keys(),
      ...courseMarksMap.keys(),
    ]);
    const attendanceVsMarks = Array.from(allCourseCodes).map((courseCode) => {
      const att = courseAttMap.get(courseCode);
      const mk = courseMarksMap.get(courseCode);
      return {
        courseCode,
        attendanceRate:
          att && att.total > 0 ? roundTwo((att.present / att.total) * 100) : 0,
        avgMark: mk && mk.count > 0 ? roundTwo(mk.markSum / mk.count) : 0,
        passRate: mk && mk.count > 0 ? roundTwo((mk.passed / mk.count) * 100) : 0,
        students: Math.max(att?.total ?? 0, mk?.count ?? 0),
      };
    });

    // Appeals summary
    const appealStatusList = [
      'submitted',
      'under_review',
      'info_requested',
      'approved',
      'rejected',
    ];
    const appealsSummary = appealStatusList.map((status) => ({
      status,
      count: appeals.filter((a) => a.status === status).length,
    }));
    const resolvedAppeals = appeals.filter((a) =>
      ['approved', 'rejected'].includes(a.status),
    );
    const avgResolutionHours =
      resolvedAppeals.length > 0
        ? roundTwo(
            resolvedAppeals.reduce(
              (s, a) =>
                s + (a.updatedAt.getTime() - a.createdAt.getTime()) / (1000 * 60 * 60),
              0,
            ) / resolvedAppeals.length,
          )
        : 0;

    // Operational alerts derived from real DB state
    const alerts: Array<{
      id: string;
      severity: 'critical' | 'warning' | 'info';
      title: string;
      detail: string;
      metric: 'papers' | 'grades' | 'appeals' | 'registrations';
    }> = [];
    if (papersPendingApproval > 0) {
      alerts.push({
        id: 'alert-papers',
        severity: 'warning',
        title: `${papersPendingApproval} question paper(s) awaiting approval`,
        detail: 'Pending HoD/Internal Examiner review or HoE approval.',
        metric: 'papers',
      });
    }
    if (pendingGradeSheets > 0) {
      alerts.push({
        id: 'alert-grades',
        severity: 'warning',
        title: `${pendingGradeSheets} grade sheet(s) pending final lock`,
        detail: 'Sheets in draft, submitted, or verified state.',
        metric: 'grades',
      });
    }
    if (pendingAppeals > 0) {
      alerts.push({
        id: 'alert-appeals',
        severity: 'critical',
        title: `${pendingAppeals} open result appeal(s)`,
        detail: 'Requires reviewer or Head of Examinations decision.',
        metric: 'appeals',
      });
    }
    if (pendingRegistrations > 0) {
      alerts.push({
        id: 'alert-regs',
        severity: 'info',
        title: `${pendingRegistrations} pending exam registration(s)`,
        detail: 'Awaiting Examination Officer approval.',
        metric: 'registrations',
      });
    }

    return {
      activeRole,
      kpis: {
        totalStudents,
        registeredStudents,
        eligibleStudents,
        ineligibleStudents,
        upcomingExams: upcomingExamsList.length,
        completedExams,
        pendingRegistrations,
        papersPendingApproval,
        pendingGradeSheets,
        approvedGrades,
        publishedResults,
        pendingAppeals,
        avgGpa,
        avgCgpa,
        passRate,
        attendanceRate,
        hallUtilizationRate,
      },
      gradeDistribution,
      facultyPerformance,
      departmentPerformance,
      semesterTrends,
      registrationFunnel,
      paperPipeline,
      gradePipeline,
      hallUtilization,
      attendanceVsMarks,
      appealsSummary,
      avgResolutionHours,
      upcomingExams: upcomingExamsList.map((s) => ({
        id: s.id,
        courseCode: s.courseOffering.course.code,
        courseTitle: s.courseOffering.course.title,
        examType: 'final',
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        status: s.status,
        registeredCount: s._count.examRegistrations,
        halls: s.hallAllocations.map((h) => h.hall.name),
      })).slice(0, 8),
      activityTimeline: auditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        entityType: log.entityType,
        actorName: log.actor?.fullName ?? log.actor?.email ?? 'System',
        createdAt: log.createdAt,
      })),
      alerts,
      systemHealth: {
        database: 'healthy',
        activeUsers,
        totalAuditLogs,
        lastUpdated: now.toISOString(),
      },
      dataMeta: {
        mode: 'actual',
        recordsAnalyzed:
          totalStudents +
          registrations.length +
          schedules.length +
          gradeSheets.length +
          results.length,
      },
    };
  }

  async getDrillDown(user: AuthenticatedUser, query: DrillDownQuery) {
    this.assertFacultyAccess(user, query.facultyId);
    const skip = (query.page - 1) * query.pageSize;
    const take = query.pageSize;

    switch (query.metric) {
      case 'students': {
        const where = {
          deletedAt: null,
          ...(query.programmeId ? { programmeId: query.programmeId } : {}),
          ...(user.roles.includes('STUDENT') ? { userId: user.id } : {}),
        };
        const [items, total] = await Promise.all([
          this.prisma.student.findMany({
            where,
            skip,
            take,
            orderBy: { registrationNo: 'asc' },
            select: {
              id: true,
              registrationNo: true,
              status: true,
              user: { select: { fullName: true, email: true } },
              programme: { select: { code: true, name: true } },
            },
          }),
          this.prisma.student.count({ where }),
        ]);
        return { metric: query.metric, items, total, page: query.page, pageSize: query.pageSize };
      }
      case 'registrations': {
        const where = {
          deletedAt: null,
          ...(query.registrationStatus ? { status: query.registrationStatus } : {}),
        };
        const [items, total] = await Promise.all([
          this.prisma.examRegistration.findMany({
            where,
            skip,
            take,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              status: true,
              createdAt: true,
              student: { select: { registrationNo: true, user: { select: { fullName: true } } } },
              examSchedule: {
                select: {
                  startsAt: true,
                  courseOffering: { select: { course: { select: { code: true, title: true } } } },
                },
              },
            },
          }),
          this.prisma.examRegistration.count({ where }),
        ]);
        return { metric: query.metric, items, total, page: query.page, pageSize: query.pageSize };
      }
      case 'exams': {
        const where = { deletedAt: null };
        const [items, total] = await Promise.all([
          this.prisma.examSchedule.findMany({
            where,
            skip,
            take,
            orderBy: { startsAt: 'asc' },
            select: {
              id: true,
              startsAt: true,
              endsAt: true,
              status: true,
              courseOffering: { select: { course: { select: { code: true, title: true } } } },
            },
          }),
          this.prisma.examSchedule.count({ where }),
        ]);
        return { metric: query.metric, items, total, page: query.page, pageSize: query.pageSize };
      }
      case 'papers': {
        const where = { deletedAt: null };
        const [items, total] = await Promise.all([
          this.prisma.questionPaper.findMany({
            where,
            skip,
            take,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              status: true,
              createdAt: true,
              courseOffering: { select: { course: { select: { code: true, title: true } } } },
            },
          }),
          this.prisma.questionPaper.count({ where }),
        ]);
        return { metric: query.metric, items, total, page: query.page, pageSize: query.pageSize };
      }
      case 'grades': {
        const where = { deletedAt: null };
        const [items, total] = await Promise.all([
          this.prisma.gradeSheet.findMany({
            where,
            skip,
            take,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              status: true,
              updatedAt: true,
              courseOffering: { select: { course: { select: { code: true, title: true } } } },
              _count: { select: { rows: true } },
            },
          }),
          this.prisma.gradeSheet.count({ where }),
        ]);
        return { metric: query.metric, items, total, page: query.page, pageSize: query.pageSize };
      }
      case 'appeals': {
        const where = {
          deletedAt: null,
          ...(query.appealStatus ? { status: query.appealStatus } : {}),
        };
        const [items, total] = await Promise.all([
          this.prisma.resultAppeal.findMany({
            where,
            skip,
            take,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              status: true,
              createdAt: true,
              student: { select: { registrationNo: true, user: { select: { fullName: true } } } },
            },
          }),
          this.prisma.resultAppeal.count({ where }),
        ]);
        return { metric: query.metric, items, total, page: query.page, pageSize: query.pageSize };
      }
      case 'halls': {
        const where = { deletedAt: null };
        const [items, total] = await Promise.all([
          this.prisma.hall.findMany({
            where,
            skip,
            take,
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true,
              building: true,
              capacity: true,
            },
          }),
          this.prisma.hall.count({ where }),
        ]);
        return { metric: query.metric, items, total, page: query.page, pageSize: query.pageSize };
      }
    }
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
