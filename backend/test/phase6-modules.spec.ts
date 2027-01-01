jest.mock(
  '../src/prisma/prisma.service',
  () => ({
    PrismaService: class PrismaService {},
  }),
  { virtual: true },
);

import 'reflect-metadata';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import {
  AuthenticatedUser,
  PERMISSION_KEY,
} from '../src/common/decorators/require-permission.decorator';
import { NotificationsController } from '../src/modules/notifications/notifications.controller';
import { listNotificationsQuerySchema } from '../src/modules/notifications/notifications.schemas';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import {
  AnalyticsController,
  ReportsController,
} from '../src/modules/reports/reports.controller';
import { ReportsService } from '../src/modules/reports/reports.service';

const USER_1_ID = '11111111-1111-4111-8111-111111111111';
const NOTIF_1_ID = '22222222-2222-4222-8222-222222222221';
const SESSION_1_ID = '33333333-3333-4333-8333-333333333331';
const OFFERING_1_ID = '44444444-4444-4444-8444-444444444441';
const SCHEDULE_1_ID = '55555555-5555-4555-8555-555555555551';
const SCHEDULE_2_ID = '55555555-5555-4555-8555-555555555552';

function makeUser(
  id: string,
  permissions: string[] = [PERMISSIONS.REPORT_VIEW],
): AuthenticatedUser {
  return {
    id,
    email: 'user@nsbm.ac.lk',
    fullName: 'Test User',
    status: 'active',
    mfaEnabled: false,
    mfaRequired: false,
    roles: ['ADMIN'],
    permissions,
    scopes: [],
    sessionId: `sess-${id}`,
  };
}

function createMockPrisma() {
  return {
    notification: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    student: {
      count: jest.fn(),
    },
    examSession: {
      count: jest.fn(),
    },
    gradeSheet: {
      count: jest.fn(),
    },
    resultAppeal: {
      count: jest.fn(),
    },
    result: {
      findMany: jest.fn(),
    },
    gradeSheetRow: {
      findMany: jest.fn(),
    },
    examAttendance: {
      findMany: jest.fn(),
    },
  };
}

describe('Phase 6 NotificationsModule', () => {
  it('parses listNotificationsQuerySchema with unreadOnly boolean strings', () => {
    const parsedTrue = listNotificationsQuerySchema.parse({
      page: '2',
      pageSize: '10',
      unreadOnly: 'true',
      channel: 'in_app',
    });
    expect(parsedTrue).toEqual({
      page: 2,
      pageSize: 10,
      unreadOnly: true,
      channel: 'in_app',
    });

    const parsedFalse = listNotificationsQuerySchema.parse({
      unreadOnly: 'false',
    });
    expect(parsedFalse.unreadOnly).toBe(false);
    expect(parsedFalse.page).toBe(1);
    expect(parsedFalse.pageSize).toBe(25);
  });

  it('lists paginated notifications and unreadCount for current user', async () => {
    const prisma = createMockPrisma();
    const service = new NotificationsService(prisma as any);
    const controller = new NotificationsController(service);
    const user = makeUser(USER_1_ID, []);

    const items = [
      {
        id: NOTIF_1_ID,
        userId: USER_1_ID,
        title: 'Results Published',
        body: 'CS101 results are now available.',
        channel: 'in_app',
        readAt: null,
        createdAt: new Date('2027-01-01T08:00:00Z'),
      },
    ];

    prisma.notification.findMany.mockResolvedValue(items);
    prisma.notification.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(3);

    const result = await controller.listNotifications(user, {
      page: 1,
      pageSize: 25,
      unreadOnly: true,
      channel: 'in_app',
    });

    expect(result).toEqual({
      data: items,
      total: 1,
      unreadCount: 3,
      page: 1,
      pageSize: 25,
    });
    expect(prisma.notification.findMany).toHaveBeenCalledWith({
      where: { userId: USER_1_ID, readAt: null, channel: 'in_app' },
      orderBy: { createdAt: 'desc' },
      skip: 0,
      take: 25,
    });
  });

  it('throws UnauthorizedException when current user is missing', async () => {
    const prisma = createMockPrisma();
    const controller = new NotificationsController(
      new NotificationsService(prisma as any),
    );

    expect(() =>
      controller.listNotifications(undefined, { page: 1, pageSize: 25 }),
    ).toThrow(UnauthorizedException);
    expect(() => controller.markAsRead(undefined, NOTIF_1_ID)).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.markAllAsRead(undefined)).toThrow(
      UnauthorizedException,
    );
  });

  it('marks a notification as read and is idempotent when already read', async () => {
    const prisma = createMockPrisma();
    const service = new NotificationsService(prisma as any);
    const controller = new NotificationsController(service);
    const user = makeUser(USER_1_ID, []);

    const unread = {
      id: NOTIF_1_ID,
      userId: USER_1_ID,
      title: 'Appeal Update',
      body: 'Your appeal is under review.',
      channel: 'in_app',
      readAt: null,
    };
    const marked = { ...unread, readAt: new Date('2027-01-01T09:00:00Z') };

    prisma.notification.findFirst.mockResolvedValueOnce(unread);
    prisma.notification.update.mockResolvedValueOnce(marked);

    const res1 = await controller.markAsRead(user, NOTIF_1_ID);
    expect(res1.readAt).toBeInstanceOf(Date);
    expect(prisma.notification.update).toHaveBeenCalledTimes(1);

    prisma.notification.findFirst.mockResolvedValueOnce(marked);
    const res2 = await controller.markAsRead(user, NOTIF_1_ID);
    expect(res2).toEqual(marked);
    expect(prisma.notification.update).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundException when marking a missing or non-owned notification', async () => {
    const prisma = createMockPrisma();
    const service = new NotificationsService(prisma as any);
    prisma.notification.findFirst.mockResolvedValue(null);

    await expect(service.markAsRead(USER_1_ID, NOTIF_1_ID)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('marks all unread notifications as read for current user', async () => {
    const prisma = createMockPrisma();
    const controller = new NotificationsController(
      new NotificationsService(prisma as any),
    );
    const user = makeUser(USER_1_ID, []);
    prisma.notification.updateMany.mockResolvedValue({ count: 4 });

    const res = await controller.markAllAsRead(user);
    expect(res).toEqual({ updatedCount: 4 });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: USER_1_ID, readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });
});

describe('Phase 6 ReportsModule & Analytics', () => {
  it('enforces REPORT_VIEW permission metadata on analytics and reports endpoints', () => {
    expect(
      Reflect.getMetadata(
        PERMISSION_KEY,
        AnalyticsController.prototype.getOverview,
      ),
    ).toBe(PERMISSIONS.REPORT_VIEW);
    expect(
      Reflect.getMetadata(
        PERMISSION_KEY,
        ReportsController.prototype.getExamSummary,
      ),
    ).toBe(PERMISSIONS.REPORT_VIEW);
    expect(
      Reflect.getMetadata(
        PERMISSION_KEY,
        ReportsController.prototype.getAttendanceSummary,
      ),
    ).toBe(PERMISSIONS.REPORT_VIEW);
    expect(
      Reflect.getMetadata(
        PERMISSION_KEY,
        ReportsController.prototype.exportCsv,
      ),
    ).toBe(PERMISSIONS.REPORT_VIEW);
  });

  it('computes analytics overview counts and passRate', async () => {
    const prisma = createMockPrisma();
    const controller = new AnalyticsController(new ReportsService(prisma as any));

    prisma.student.count.mockResolvedValue(120);
    prisma.examSession.count.mockResolvedValue(2);
    prisma.gradeSheet.count.mockResolvedValue(5);
    prisma.resultAppeal.count.mockResolvedValue(3);
    prisma.result.findMany.mockResolvedValue([
      { gradeLetter: 'A', gradePoints: 3.7 },
      { gradeLetter: 'B', gradePoints: 3.0 },
      { gradeLetter: 'C', gradePoints: 2.0 },
      { gradeLetter: 'F', gradePoints: 0.0 },
    ]);

    const overview = await controller.getOverview();
    expect(overview).toEqual({
      students: 120,
      activeSessions: 2,
      pendingApprovals: 5,
      openAppeals: 3,
      passRate: 75,
      totalResults: 4,
    });
  });

  it('returns passRate 0 in overview when there are no results', async () => {
    const prisma = createMockPrisma();
    const service = new ReportsService(prisma as any);

    prisma.student.count.mockResolvedValue(0);
    prisma.examSession.count.mockResolvedValue(0);
    prisma.gradeSheet.count.mockResolvedValue(0);
    prisma.resultAppeal.count.mockResolvedValue(0);
    prisma.result.findMany.mockResolvedValue([]);

    const overview = await service.getOverview();
    expect(overview.passRate).toBe(0);
    expect(overview.totalResults).toBe(0);
  });

  it('computes exam-summary pass/fail and grade distribution', async () => {
    const prisma = createMockPrisma();
    const controller = new ReportsController(new ReportsService(prisma as any));

    prisma.gradeSheetRow.findMany.mockResolvedValue([
      { rawMark: 88, gradeLetter: 'A+', gradePoints: 4.0 },
      { rawMark: 76, gradeLetter: 'A', gradePoints: 3.7 },
      { rawMark: 50, gradeLetter: 'C', gradePoints: 2.0 },
      { rawMark: 30, gradeLetter: 'F', gradePoints: 0.0 },
    ]);

    const summary = await controller.getExamSummary({
      examSessionId: SESSION_1_ID,
      courseOfferingId: OFFERING_1_ID,
    });

    expect(summary).toEqual({
      total: 4,
      passed: 3,
      failed: 1,
      passRate: 75,
      averageMark: 61,
      gradeDistribution: [
        { gradeLetter: 'A', count: 1, percentage: 25 },
        { gradeLetter: 'A+', count: 1, percentage: 25 },
        { gradeLetter: 'C', count: 1, percentage: 25 },
        { gradeLetter: 'F', count: 1, percentage: 25 },
      ],
    });
  });

  it('computes attendance-summary overall and bySchedule', async () => {
    const prisma = createMockPrisma();
    const controller = new ReportsController(new ReportsService(prisma as any));
    const startsAt = new Date('2027-01-10T09:00:00Z');

    prisma.examAttendance.findMany.mockResolvedValue([
      {
        examScheduleId: SCHEDULE_1_ID,
        present: true,
        examSchedule: {
          id: SCHEDULE_1_ID,
          examSessionId: SESSION_1_ID,
          startsAt,
          courseOffering: {
            id: OFFERING_1_ID,
            course: { code: 'CS101', title: 'Intro to CS' },
          },
        },
      },
      {
        examScheduleId: SCHEDULE_1_ID,
        present: false,
        examSchedule: {
          id: SCHEDULE_1_ID,
          examSessionId: SESSION_1_ID,
          startsAt,
          courseOffering: {
            id: OFFERING_1_ID,
            course: { code: 'CS101', title: 'Intro to CS' },
          },
        },
      },
      {
        examScheduleId: SCHEDULE_2_ID,
        present: true,
        examSchedule: {
          id: SCHEDULE_2_ID,
          examSessionId: SESSION_1_ID,
          startsAt,
          courseOffering: {
            id: OFFERING_1_ID,
            course: { code: 'CS102', title: 'Data Structures' },
          },
        },
      },
    ]);

    const summary = await controller.getAttendanceSummary({
      examSessionId: SESSION_1_ID,
    });

    expect(summary).toEqual({
      totalRecorded: 3,
      presentCount: 2,
      absentCount: 1,
      attendanceRate: 66.67,
      bySchedule: [
        {
          examScheduleId: SCHEDULE_1_ID,
          courseCode: 'CS101',
          courseTitle: 'Intro to CS',
          startsAt,
          total: 2,
          present: 1,
          absent: 1,
          attendanceRate: 50,
        },
        {
          examScheduleId: SCHEDULE_2_ID,
          courseCode: 'CS102',
          courseTitle: 'Data Structures',
          startsAt,
          total: 1,
          present: 1,
          absent: 0,
          attendanceRate: 100,
        },
      ],
    });
  });

  it('exports exam-summary and attendance-summary as CSV with proper escaping', async () => {
    const prisma = createMockPrisma();
    const controller = new ReportsController(new ReportsService(prisma as any));

    prisma.gradeSheetRow.findMany.mockResolvedValue([
      { rawMark: 85, gradeLetter: 'A+', gradePoints: 4.0 },
      { rawMark: 40, gradeLetter: 'F', gradePoints: 0.0 },
    ]);

    const examCsv = await controller.exportCsv({ type: 'exam-summary' });
    expect(examCsv).toBe(
      'GradeLetter,Count,Percentage(%)\r\nA+,1,50\r\nF,1,50\r\n',
    );

    prisma.examAttendance.findMany.mockResolvedValue([
      {
        examScheduleId: SCHEDULE_1_ID,
        present: true,
        examSchedule: {
          id: SCHEDULE_1_ID,
          examSessionId: SESSION_1_ID,
          startsAt: new Date('2027-01-10T09:00:00Z'),
          courseOffering: {
            id: OFFERING_1_ID,
            course: { code: 'CS101', title: 'Algorithms, Part "I"' },
          },
        },
      },
    ]);

    const attendanceCsv = await controller.exportCsv({
      type: 'attendance-summary',
    });
    expect(attendanceCsv).toBe(
      `ExamScheduleId,CourseCode,CourseTitle,TotalRecorded,Present,Absent,AttendanceRate(%)\r\n${SCHEDULE_1_ID},CS101,"Algorithms, Part ""I""",1,1,0,100\r\n`,
    );
  });
});
