import { z } from 'zod';
import {
  createLecturerSchema,
  paginationSchema,
  updateLecturerSchema,
  uuid,
} from '@nsbm/shared';

export const listLecturersQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  departmentId: uuid.optional(),
});
export type ListLecturersQuery = z.infer<typeof listLecturersQuerySchema>;

export { createLecturerSchema, updateLecturerSchema };
export type { CreateLecturerInput, UpdateLecturerInput } from '@nsbm/shared';
