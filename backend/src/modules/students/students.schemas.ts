import { z } from 'zod';
import {
  createStudentSchema,
  paginationSchema,
  updateStudentSchema,
  uuid,
} from '@nsbm/shared';

export const listStudentsQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  programmeId: uuid.optional(),
  currentYear: z.coerce.number().int().min(1).max(6).optional(),
  status: z.enum(['active', 'suspended', 'graduated', 'withdrawn']).optional(),
});
export type ListStudentsQuery = z.infer<typeof listStudentsQuerySchema>;

export const bulkImportStudentItemSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  registrationNo: z.string().trim().min(3).max(40),
  programmeId: uuid,
  currentYear: z.coerce.number().int().min(1).max(6).default(1),
  status: z.enum(['active', 'suspended', 'graduated', 'withdrawn']).default('active'),
});

export const bulkImportStudentsSchema = z.object({
  students: z.array(bulkImportStudentItemSchema).min(1).max(500),
});
export type BulkImportStudentsInput = z.infer<typeof bulkImportStudentsSchema>;

export { createStudentSchema, updateStudentSchema };
export type { CreateStudentInput, UpdateStudentInput } from '@nsbm/shared';
