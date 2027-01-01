import { z } from 'zod';

export const assignInvigilatorSchema = z.object({
  examScheduleId: z.string().uuid('examScheduleId must be a valid UUID'),
  userId: z.string().uuid('userId must be a valid UUID'),
  hallId: z.string().uuid('hallId must be a valid UUID'),
});
export type AssignInvigilatorInput = z.infer<typeof assignInvigilatorSchema>;

export const attendanceEntrySchema = z.object({
  studentId: z.string().uuid('studentId must be a valid UUID'),
  present: z.boolean(),
});
export type AttendanceEntryInput = z.infer<typeof attendanceEntrySchema>;

export const singleAttendanceSchema = z.object({
  examScheduleId: z.string().uuid('examScheduleId must be a valid UUID'),
  studentId: z.string().uuid('studentId must be a valid UUID'),
  present: z.boolean(),
});

export const batchAttendanceSchema = z.object({
  examScheduleId: z.string().uuid('examScheduleId must be a valid UUID'),
  records: z
    .array(attendanceEntrySchema)
    .min(1, 'At least one attendance record is required'),
});

export const markAttendanceSchema = z.union([
  singleAttendanceSchema,
  batchAttendanceSchema,
]);
export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;

export const createIncidentSchema = z.object({
  examScheduleId: z.string().uuid('examScheduleId must be a valid UUID'),
  hallId: z.string().uuid('hallId must be a valid UUID'),
  description: z
    .string()
    .trim()
    .min(1, 'Incident description is required')
    .max(4000),
});
export type CreateIncidentInput = z.infer<typeof createIncidentSchema>;
