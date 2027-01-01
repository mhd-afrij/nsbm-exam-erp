import { z } from 'zod';
import { paginationSchema } from '@nsbm/shared';

const optionalBooleanFromQuery = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  if (val === true || val === 'true') return true;
  if (val === false || val === 'false') return false;
  return val;
}, z.boolean().optional());

export const listNotificationsQuerySchema = paginationSchema.extend({
  unreadOnly: optionalBooleanFromQuery,
  channel: z.string().trim().min(1).max(50).optional(),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
