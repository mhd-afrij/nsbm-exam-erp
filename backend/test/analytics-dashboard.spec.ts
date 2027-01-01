import { ReportsService } from '../src/modules/reports/reports.service';

function createMockPrisma() {
  return {
    academicYear: { findMany: jest.fn().mockResolvedValue([{ id: 'ay-1', yearLabel: '2026/2027' }]) },
    semester: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'sem-1', semesterNumber: 1, academicYearId: 'ay-1', academicYear: { yearLabel: '2026/2027' } },
      ]),
    },
    faculty: { findMany: jest.fn().mockResolvedValue([{ id: 'fac-1', name: 'Computing', code: 'FOC' }]) },
    department: { findMany: jest.fn().mockResolvedValue([{ id: 'dep-1', name: 'SE', code: 'SE', facultyId: 'fac-1' }]) },
    programme: { findMany: jest.fn().mockResolvedValue([]) },
    course: { findMany: jest.fn().mockResolvedValue([]) },
    student: { count: jest.fn().mockResolvedValue(120), findFirst: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]) },
    examRegistration: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'r1', status: 'approved', studentId: 's1', createdAt: new Date() },
        { id: 'r2', status: 'pending', studentId: 's2', createdAt: new Date() },
      ]),
    },
    examSchedule: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    questionPaper: { findMany: jest.fn().mockResolvedValue([{ id: 'p1', status: 'submitted', createdAt: new Date() }]), count: jest.fn().mockResolvedValue(1) },
    gradeSheet: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    result: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'res-1', gradeLetter: 'A', gradePoints: 4, publishedAt: new Date(), student: { programme: { department: { id: 'dep-1', name: 'SE', facultyId: 'fac-1' } } } },
        { id: 'res-2', gradeLetter: 'F', gradePoints: 0, publishedAt: new Date(), student: { programme: { department: { id: 'dep-1', name: 'SE', facultyId: 'fac-1' } } } },
      ]),
    },
    resultAppeal: { findMany: jest.fn().mockResolvedValue([{ id: 'a1', status: 'submitted', createdAt: new Date(), updatedAt: new Date() }]), count: jest.fn().mockResolvedValue(1) },
    gpaCalculation: {
      findMany: jest.fn().mockResolvedValue([
        { gpa: 3.5, cgpa: 3.4, semester: { semesterNumber: 1, academicYear: { yearLabel: '2026/2027' } }, student: { programme: { department: { id: 'dep-1', facultyId: 'fac-1' } } } },
      ]),
    },
    examAttendance: { findMany: jest.fn().mockResolvedValue([{ present: true, examSchedule: null }]) },
    hall: { findMany: jest.fn().mockResolvedValue([{ id: 'h1', name: 'Hall A', building: 'Main', capacity: 100 }]), count: jest.fn().mockResolvedValue(1) },
    hallAllocation: { findMany: jest.fn().mockResolvedValue([{ hallId: 'h1', allocatedCapacity: 60 }]) },
    auditLog: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(15) },
    user: { count: jest.fn().mockResolvedValue(10) },
  };
}

describe('ReportsService Dashboard Analytics', () => {
  it('returns filter options from Prisma', async () => {
    const prisma = createMockPrisma();
    const service = new ReportsService(prisma as any);
    const opts = await service.getFilterOptions();
    expect(opts.academicYears).toHaveLength(1);
    expect(opts.semesters[0].label).toContain('2026/2027');
    expect(opts.faculties[0].code).toBe('FOC');
  });

  it('computes all 17 KPIs and charts from actual DB records', async () => {
    const prisma = createMockPrisma();
    const service = new ReportsService(prisma as any);
    const user = {
      id: 'u1',
      email: 'admin@nsbm.ac.lk',
      fullName: 'Admin',
      status: 'active',
      mfaEnabled: false,
      mfaRequired: false,
      roles: ['SUPER_ADMIN'],
      permissions: [],
      scopes: [],
      sessionId: 'sess-1',
    };
    const res = await service.getDashboardAnalytics(user as any, {});
    expect(res.kpis.totalStudents).toBe(120);
    expect(res.kpis.registeredStudents).toBe(2);
    expect(res.kpis.pendingRegistrations).toBe(1);
    expect(res.kpis.papersPendingApproval).toBe(1);
    expect(res.kpis.publishedResults).toBe(2);
    expect(res.kpis.passRate).toBe(50);
    expect(res.kpis.avgGpa).toBe(3.5);
    expect(res.kpis.hallUtilizationRate).toBe(60);
    expect(res.gradeDistribution).toHaveLength(2);
    expect(res.dataMeta.mode).toBe('actual');
  });

  it('returns paginated drill-down records', async () => {
    const prisma = createMockPrisma();
    const service = new ReportsService(prisma as any);
    const user = { id: 'u1', roles: ['SUPER_ADMIN'] } as any;
    const res = await service.getDrillDown(user, { metric: 'halls', page: 1, pageSize: 20 });
    expect(res.metric).toBe('halls');
    expect(res.total).toBe(1);
    expect(res.items).toHaveLength(1);
  });
});
