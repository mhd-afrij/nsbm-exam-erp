import { z } from 'zod';
import { paginationSchema, uuid } from '@nsbm/shared';

export const listAuditLogsQuerySchema = paginationSchema.extend({
  actorId: uuid.optional(),
  action: z.string().trim().optional(),
  entityType: z.string().trim().optional(),
  entityId: uuid.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
});
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
