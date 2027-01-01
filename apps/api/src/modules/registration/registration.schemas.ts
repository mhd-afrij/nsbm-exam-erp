import { z } from 'zod';
import { paginationSchema, uuid } from '@nsbm/shared';

export const eligibilityQuerySchema = z.object({
  studentId: uuid.optional(),
});
export type EligibilityQuery = z.infer<typeof eligibilityQuerySchema>;

export const createRegistrationSchema = z.object({
  examScheduleId: uuid,
  studentId: uuid.optional(),
});
export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;

export const listRegistrationsQuerySchema = paginationSchema.extend({
  scheduleId: uuid.optional(),
  examScheduleId: uuid.optional(),
  studentId: uuid.optional(),
  status: z.enum(['pending', 'approved', 'rejected', 'cancelled']).optional(),
});
export type ListRegistrationsQuery = z.infer<typeof listRegistrationsQuerySchema>;

export const rejectRegistrationSchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
});
export type RejectRegistrationInput = z.infer<typeof rejectRegistrationSchema>;

export const allocateSeatingSchema = z.object({
  examScheduleId: uuid,
  includePending: z.boolean().default(false),
});
export type AllocateSeatingInput = z.infer<typeof allocateSeatingSchema>;
