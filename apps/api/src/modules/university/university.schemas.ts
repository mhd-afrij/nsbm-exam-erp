import { z } from 'zod';
import {
  createAcademicYearSchema,
  createDepartmentSchema,
  createFacultySchema,
  createProgrammeSchema,
  createSemesterSchema,
  paginationSchema,
  updateAcademicYearSchema,
  updateDepartmentSchema,
  updateFacultySchema,
  updateProgrammeSchema,
  updateSemesterSchema,
  uuid,
} from '@nsbm/shared';

export const listUniversityQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
});
export type ListUniversityQuery = z.infer<typeof listUniversityQuerySchema>;

export const listDepartmentsQuerySchema = listUniversityQuerySchema.extend({
  facultyId: uuid.optional(),
});
export type ListDepartmentsQuery = z.infer<typeof listDepartmentsQuerySchema>;

export const listProgrammesQuerySchema = listUniversityQuerySchema.extend({
  departmentId: uuid.optional(),
});
export type ListProgrammesQuery = z.infer<typeof listProgrammesQuerySchema>;

export const listSemestersQuerySchema = paginationSchema.extend({
  academicYearId: uuid.optional(),
});
export type ListSemestersQuery = z.infer<typeof listSemestersQuerySchema>;

export {
  createFacultySchema,
  updateFacultySchema,
  createDepartmentSchema,
  updateDepartmentSchema,
  createProgrammeSchema,
  updateProgrammeSchema,
  createAcademicYearSchema,
  updateAcademicYearSchema,
  createSemesterSchema,
  updateSemesterSchema,
};
export type {
  CreateFacultyInput,
  UpdateFacultyInput,
  CreateDepartmentInput,
  UpdateDepartmentInput,
  CreateProgrammeInput,
  UpdateProgrammeInput,
  CreateAcademicYearInput,
  UpdateAcademicYearInput,
  CreateSemesterInput,
  UpdateSemesterInput,
} from '@nsbm/shared';
