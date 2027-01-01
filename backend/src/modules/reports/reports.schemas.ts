import { z } from 'zod';
import { uuid } from '@nsbm/shared';

export const examSummaryQuerySchema = z.object({
  examSessionId: uuid.optional(),
  courseOfferingId: uuid.optional(),
  semesterId: uuid.optional(),
});
export type ExamSummaryQuery = z.infer<typeof examSummaryQuerySchema>;

export const attendanceSummaryQuerySchema = z.object({
  examSessionId: uuid.optional(),
  examScheduleId: uuid.optional(),
});
export type AttendanceSummaryQuery = z.infer<typeof attendanceSummaryQuerySchema>;

export const exportCsvQuerySchema = z.object({
  type: z
    .enum(['exam-summary', 'attendance-summary'])
    .default('exam-summary'),
  examSessionId: uuid.optional(),
  courseOfferingId: uuid.optional(),
  semesterId: uuid.optional(),
  examScheduleId: uuid.optional(),
});
export type ExportCsvQuery = z.infer<typeof exportCsvQuerySchema>;

export const dashboardAnalyticsQuerySchema = z.object({
  academicYearId: uuid.optional(),
  semesterId: uuid.optional(),
  facultyId: uuid.optional(),
  departmentId: uuid.optional(),
  programmeId: uuid.optional(),
  courseId: uuid.optional(),
  batch: z.string().trim().max(40).optional(),
  examType: z.string().trim().max(40).optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  gradeCategory: z.string().trim().max(20).optional(),
  registrationStatus: z.string().trim().max(30).optional(),
  appealStatus: z.string().trim().max(30).optional(),
  roleView: z.string().trim().max(40).optional(),
});
export type DashboardAnalyticsQuery = z.infer<typeof dashboardAnalyticsQuerySchema>;

export const drillDownQuerySchema = dashboardAnalyticsQuerySchema.extend({
  metric: z.enum([
    'students',
    'registrations',
    'exams',
    'papers',
    'grades',
    'appeals',
    'halls',
  ]),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type DrillDownQuery = z.infer<typeof drillDownQuerySchema>;
