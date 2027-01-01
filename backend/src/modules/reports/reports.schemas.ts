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
