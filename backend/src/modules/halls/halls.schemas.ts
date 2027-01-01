import { z } from 'zod';
import { paginationSchema } from '@nsbm/shared';

export const listHallsQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  building: z.string().trim().optional(),
});
export type ListHallsQuery = z.infer<typeof listHallsQuerySchema>;

export const createHallSchema = z.object({
  name: z.string().trim().min(1, 'Hall name is required').max(120),
  building: z.string().trim().min(1, 'Building is required').max(120),
  capacity: z.coerce.number().int().min(1).max(5000),
});
export type CreateHallInput = z.infer<typeof createHallSchema>;

export const updateHallSchema = createHallSchema.partial();
export type UpdateHallInput = z.infer<typeof updateHallSchema>;
