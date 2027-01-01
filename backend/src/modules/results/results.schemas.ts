import { z } from 'zod';
import { paginationSchema, uuid } from '@nsbm/shared';

export const publishResultsSchema = z.object({
  examSessionId: uuid,
  semesterId: uuid.optional(),
});
export type PublishResultsInput = z.infer<typeof publishResultsSchema>;

export const listMyResultsQuerySchema = paginationSchema.extend({
  semesterId: uuid.optional(),
});
export type ListMyResultsQuery = z.infer<typeof listMyResultsQuerySchema>;

export const listSessionResultsQuerySchema = paginationSchema.extend({
  courseOfferingId: uuid.optional(),
});
export type ListSessionResultsQuery = z.infer<typeof listSessionResultsQuerySchema>;
