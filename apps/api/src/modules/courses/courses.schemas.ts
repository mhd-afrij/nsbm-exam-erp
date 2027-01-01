import { z } from 'zod';
import {
  createCourseOfferingSchema,
  createEnrolmentSchema,
  paginationSchema,
  uuid,
} from '@nsbm/shared';

export const listCoursesQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  departmentId: uuid.optional(),
});
export type ListCoursesQuery = z.infer<typeof listCoursesQuerySchema>;

export const createCourseBodySchema = z
  .object({
    code: z.string().trim().min(3).max(20).toUpperCase().optional(),
    courseCode: z.string().trim().min(3).max(20).toUpperCase().optional(),
    title: z.string().trim().min(2).max(150),
    credits: z.coerce.number().int().min(1).max(30),
    departmentId: uuid,
  })
  .refine((v) => Boolean(v.code || v.courseCode), {
    message: 'Course code is required',
    path: ['code'],
  });
export type CreateCourseBody = z.infer<typeof createCourseBodySchema>;

export const updateCourseBodySchema = z.object({
  code: z.string().trim().min(3).max(20).toUpperCase().optional(),
  courseCode: z.string().trim().min(3).max(20).toUpperCase().optional(),
  title: z.string().trim().min(2).max(150).optional(),
  credits: z.coerce.number().int().min(1).max(30).optional(),
  departmentId: uuid.optional(),
});
export type UpdateCourseBody = z.infer<typeof updateCourseBodySchema>;

export const addPrerequisiteSchema = z.object({
  prerequisiteId: uuid,
});
export type AddPrerequisiteInput = z.infer<typeof addPrerequisiteSchema>;

export const listOfferingsQuerySchema = paginationSchema.extend({
  courseId: uuid.optional(),
  semesterId: uuid.optional(),
  lecturerId: uuid.optional(),
});
export type ListOfferingsQuery = z.infer<typeof listOfferingsQuerySchema>;

export const updateCourseOfferingSchema = z.object({
  lecturerId: uuid.nullable().optional(),
});
export type UpdateCourseOfferingInput = z.infer<typeof updateCourseOfferingSchema>;

export { createCourseOfferingSchema, createEnrolmentSchema };
export type {
  CreateCourseOfferingInput,
  CreateEnrolmentInput,
} from '@nsbm/shared';
