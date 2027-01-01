import { z } from 'zod';

// Shared input rules. Domain schemas are added per module in Phase 1 onward.
export const uuid = z.string().uuid();
export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
