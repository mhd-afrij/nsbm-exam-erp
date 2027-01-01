import { z } from 'zod';
import { paginationSchema, uuid } from '@nsbm/shared';

export const EXAM_SESSION_STATUSES = ['draft', 'open', 'closed'] as const;
export type ExamSessionStatus = (typeof EXAM_SESSION_STATUSES)[number];

export const EXAM_SCHEDULE_STATUSES = [
  'draft',
  'scheduled',
  'approved',
  'published',
  'completed',
  'cancelled',
] as const;
export type ExamScheduleStatus = (typeof EXAM_SCHEDULE_STATUSES)[number];

// ---- Exam Sessions ----

export const listExamSessionsQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  status: z.enum(EXAM_SESSION_STATUSES).optional(),
});
export type ListExamSessionsQuery = z.infer<typeof listExamSessionsQuerySchema>;

export const createExamSessionSchema = z
  .object({
    name: z.string().trim().min(2, 'Session name is required').max(150),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    status: z.enum(EXAM_SESSION_STATUSES).default('draft'),
  })
  .refine((v) => v.endDate >= v.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  });
export type CreateExamSessionInput = z.infer<typeof createExamSessionSchema>;

export const updateExamSessionSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  status: z.enum(EXAM_SESSION_STATUSES).optional(),
});
export type UpdateExamSessionInput = z.infer<typeof updateExamSessionSchema>;

export const transitionExamSessionStatusSchema = z.object({
  status: z.enum(EXAM_SESSION_STATUSES),
});
export type TransitionExamSessionStatusInput = z.infer<
  typeof transitionExamSessionStatusSchema
>;

// ---- Exam Schedules & Hall Allocations ----

export const hallAllocationInputSchema = z.object({
  hallId: uuid,
  allocatedCapacity: z.coerce.number().int().min(1).max(5000),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
});
export type HallAllocationInput = z.infer<typeof hallAllocationInputSchema>;

export const listExamSchedulesQuerySchema = paginationSchema.extend({
  examSessionId: uuid.optional(),
  courseOfferingId: uuid.optional(),
  status: z.enum(EXAM_SCHEDULE_STATUSES).optional(),
  search: z.string().trim().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export type ListExamSchedulesQuery = z.infer<
  typeof listExamSchedulesQuerySchema
>;

export const createExamScheduleSchema = z
  .object({
    examSessionId: uuid,
    courseOfferingId: uuid,
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    status: z.enum(['draft', 'scheduled']).default('draft'),
    hallAllocations: z.array(hallAllocationInputSchema).default([]),
  })
  .refine((v) => v.endsAt > v.startsAt, {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });
export type CreateExamScheduleInput = z.infer<typeof createExamScheduleSchema>;

export const updateExamScheduleSchema = z.object({
  examSessionId: uuid.optional(),
  courseOfferingId: uuid.optional(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
  status: z.enum(EXAM_SCHEDULE_STATUSES).optional(),
  hallAllocations: z.array(hallAllocationInputSchema).optional(),
});
export type UpdateExamScheduleInput = z.infer<typeof updateExamScheduleSchema>;

export const checkConflictsSchema = z
  .object({
    excludeScheduleId: uuid.optional(),
    examSessionId: uuid.optional(),
    courseOfferingId: uuid,
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    hallAllocations: z.array(hallAllocationInputSchema).default([]),
  })
  .refine((v) => v.endsAt > v.startsAt, {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });
export type CheckConflictsInput = z.infer<typeof checkConflictsSchema>;
