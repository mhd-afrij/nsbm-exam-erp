import { ForbiddenException } from '@nestjs/common';
import { AuthService } from '../src/modules/auth/auth.service';
import { ReportsService } from '../src/modules/reports/reports.service';

const FAC_FOC = { id: 'fac-foc', code: 'FOC', name: 'Faculty of Computing' };
const FAC_FOB = { id: 'fac-fob', code: 'FOB', name: 'Faculty of Business' };
const FAC_FOE = { id: 'fac-foe', code: 'FOE', name: 'Faculty of Engineering' };

function createAuthMockPrisma(overrides: Record<string, any> = {}) {
  return {
    session: {
      findUnique: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    },
    faculty: {
      findMany: jest.fn().mockResolvedValue([FAC_FOC, FAC_FOB, FAC_FOE]),
    },
    department: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    programme: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    student: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    lecturer: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    ...overrides,
  };
}

function createConfigServiceMock() {
  return {
    get: jest.fn((key: string) => {
      if (key === 'SESSION_IDLE_MINUTES') return '30';
      return undefined;
    }),
  };
}

function makeSessionRecord(
  userId: string,
  roles: Array<{ code: string; scopeType: string; scopeId: string | null }>,
) {
  return {
    id: 'sess-1',
    userId,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 600_000),
    lastSeenAt: new Date(),
    user: {
      id: userId,
      email: `${userId}@nsbm.ac.lk`,
      fullName: 'Test User',
      status: 'active',
      deletedAt: null,
      mfaSecret: null,
      mfaRequired: false,
      userRoles: roles.map((r) => ({
        scopeType: r.scopeType,
        scopeId: r.scopeId,
        role: {
          code: r.code,
          deletedAt: null,
          rolePermissions: [],
        },
      })),
    },
  };
}

function createReportsMockPrisma() {
  return {
    academicYear: { findMany: jest.fn().mockResolvedValue([{ id: 'ay-1', yearLabel: '2026/2027' }]) },
    semester: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'sem-1', semesterNumber: 1, academicYearId: 'ay-1', academicYear: { yearLabel: '2026/2027' } },
      ]),
    },
    faculty: { findMany: jest.fn().mockResolvedValue([FAC_FOC, FAC_FOB, FAC_FOE]) },
    department: { findMany: jest.fn().mockResolvedValue([]) },
    programme: { findMany: jest.fn().mockResolvedValue([]) },
    course: { findMany: jest.fn().mockResolvedValue([]) },
    student: { count: jest.fn().mockResolvedValue(0), findFirst: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]) },
    examRegistration: { findMany: jest.fn().mockResolvedValue([]) },
    examSchedule: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    questionPaper: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    gradeSheet: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    result: { findMany: jest.fn().mockResolvedValue([]) },
    resultAppeal: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    gpaCalculation: { findMany: jest.fn().mockResolvedValue([]) },
    examAttendance: { findMany: jest.fn().mockResolvedValue([]) },
    hall: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    hallAllocation: { findMany: jest.fn().mockResolvedValue([]) },
    auditLog: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    user: { count: jest.fn().mockResolvedValue(0) },
  };
}

describe('Faculty Theme & RBAC', () => {
  describe('AuthService.buildAuthenticatedUser', () => {
    it('grants allFacultiesAccess and all active faculties for admin roles', async () => {
      const prisma = createAuthMockPrisma();
      prisma.session.findUnique.mockResolvedValue(
        makeSessionRecord('admin-1', [{ code: 'ADMIN', scopeType: 'university', scopeId: null }]),
      );

      const authService = new AuthService(prisma as any, createConfigServiceMock() as any);
      const user = await authService.validateSession('raw-token');

      expect(user).not.toBeNull();
      expect(user!.allFacultiesAccess).toBe(true);
      expect(user!.authorizedFaculties).toEqual([FAC_FOC, FAC_FOB, FAC_FOE]);
    });

    it('grants allFacultiesAccess when any role has university scopeType', async () => {
      const prisma = createAuthMockPrisma();
      prisma.session.findUnique.mockResolvedValue(
        makeSessionRecord('officer-1', [{ code: 'CUSTOM_REVIEWER', scopeType: 'university', scopeId: null }]),
      );

      const authService = new AuthService(prisma as any, createConfigServiceMock() as any);
      const user = await authService.validateSession('raw-token');

      expect(user!.allFacultiesAccess).toBe(true);
      expect(user!.authorizedFaculties).toHaveLength(3);
    });

    it('restricts student authorizedFaculties to their programme department faculty', async () => {
      const prisma = createAuthMockPrisma({
        faculty: { findMany: jest.fn().mockResolvedValue([FAC_FOC]) },
        student: {
          findFirst: jest.fn().mockResolvedValue({
            programme: {
              department: {
                facultyId: FAC_FOC.id,
                faculty: { ...FAC_FOC, deletedAt: null },
              },
            },
          }),
        },
      });
      prisma.session.findUnique.mockResolvedValue(
        makeSessionRecord('student-1', [{ code: 'STUDENT', scopeType: 'programme', scopeId: 'prog-1' }]),
      );

      const authService = new AuthService(prisma as any, createConfigServiceMock() as any);
      const user = await authService.validateSession('raw-token');

      expect(user!.allFacultiesAccess).toBe(false);
      expect(user!.authorizedFaculties).toEqual([FAC_FOC]);
      expect(prisma.faculty.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: [FAC_FOC.id] }, deletedAt: null },
        }),
      );
    });

    it('restricts lecturer authorizedFaculties to their department faculty', async () => {
      const prisma = createAuthMockPrisma({
        faculty: { findMany: jest.fn().mockResolvedValue([FAC_FOB]) },
        lecturer: {
          findFirst: jest.fn().mockResolvedValue({
            department: {
              facultyId: FAC_FOB.id,
              faculty: { ...FAC_FOB, deletedAt: null },
            },
          }),
        },
      });
      prisma.session.findUnique.mockResolvedValue(
        makeSessionRecord('lecturer-1', [{ code: 'LECTURER', scopeType: 'department', scopeId: 'dep-1' }]),
      );

      const authService = new AuthService(prisma as any, createConfigServiceMock() as any);
      const user = await authService.validateSession('raw-token');

      expect(user!.allFacultiesAccess).toBe(false);
      expect(user!.authorizedFaculties).toEqual([FAC_FOB]);
    });

    it('does not break when partial Prisma mocks omit faculty/student/lecturer/department/programme', async () => {
      const partialPrisma = {
        session: {
          findUnique: jest.fn().mockResolvedValue(
            makeSessionRecord('student-2', [{ code: 'STUDENT', scopeType: 'faculty', scopeId: FAC_FOE.id }]),
          ),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      const authService = new AuthService(partialPrisma as any, createConfigServiceMock() as any);
      const user = await authService.validateSession('raw-token');

      expect(user).not.toBeNull();
      expect(user!.allFacultiesAccess).toBe(false);
      expect(user!.authorizedFaculties).toEqual([]);
    });
  });

  describe('ReportsService faculty RBAC', () => {
    it('filters faculties in getFilterOptions for restricted users', async () => {
      const prisma = createReportsMockPrisma();
      const service = new ReportsService(prisma as any);

      const restrictedUser = {
        id: 'student-1',
        roles: ['STUDENT'],
        allFacultiesAccess: false,
        authorizedFaculties: [FAC_FOC],
      } as any;

      const opts = await service.getFilterOptions(restrictedUser);
      expect(opts.faculties).toEqual([FAC_FOC]);
    });

    it('throws ForbiddenException in getDashboardAnalytics when querying unauthorized facultyId', async () => {
      const prisma = createReportsMockPrisma();
      const service = new ReportsService(prisma as any);

      const restrictedUser = {
        id: 'lecturer-1',
        roles: ['LECTURER'],
        allFacultiesAccess: false,
        authorizedFaculties: [FAC_FOC],
      } as any;

      await expect(
        service.getDashboardAnalytics(restrictedUser, { facultyId: FAC_FOB.id }),
      ).rejects.toThrow(
        new ForbiddenException('Access to the requested faculty is not authorized'),
      );
    });

    it('throws ForbiddenException in getDrillDown when querying unauthorized facultyId', async () => {
      const prisma = createReportsMockPrisma();
      const service = new ReportsService(prisma as any);

      const restrictedUser = {
        id: 'lecturer-1',
        roles: ['LECTURER'],
        allFacultiesAccess: false,
        authorizedFaculties: [FAC_FOC],
      } as any;

      await expect(
        service.getDrillDown(restrictedUser, {
          metric: 'halls',
          facultyId: FAC_FOE.id,
          page: 1,
          pageSize: 20,
        }),
      ).rejects.toThrow(
        new ForbiddenException('Access to the requested faculty is not authorized'),
      );
    });

    it('allows getDashboardAnalytics when facultyId is in authorizedFaculties', async () => {
      const prisma = createReportsMockPrisma();
      const service = new ReportsService(prisma as any);

      const restrictedUser = {
        id: 'lecturer-1',
        roles: ['LECTURER'],
        allFacultiesAccess: false,
        authorizedFaculties: [FAC_FOC],
      } as any;

      const res = await service.getDashboardAnalytics(restrictedUser, { facultyId: FAC_FOC.id });
      expect(res.kpis).toBeDefined();
    });
  });
});
