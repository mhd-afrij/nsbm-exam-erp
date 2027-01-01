import { z } from 'zod';
import { ROLES, SCOPE_TYPES } from '../constants/roles';

// Common primitives
export const uuid = z.string().uuid();
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export const pagination = paginationSchema;
export type PaginationInput = z.infer<typeof paginationSchema>;

export const idParamSchema = z.object({
  id: uuid,
});

// Auth & User schemas
export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const mfaVerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit verification code'),
});
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be at most 128 characters');

export const roleAssignmentSchema = z.object({
  role: z.enum(ROLES),
  scopeType: z.enum(SCOPE_TYPES).default('university'),
  scopeId: uuid.nullable().optional(),
});
export type RoleAssignmentInput = z.infer<typeof roleAssignmentSchema>;

export const createUserSchema = z.object({
  email: z.string().trim().email(),
  password: passwordSchema,
  fullName: z.string().trim().min(2).max(120),
  roles: z.array(roleAssignmentSchema).min(1).optional(),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  status: z.enum(['active', 'locked', 'disabled']).optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

// University structure schemas
export const createFacultySchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20).toUpperCase(),
});
export const updateFacultySchema = createFacultySchema.partial();
export type CreateFacultyInput = z.infer<typeof createFacultySchema>;
export type UpdateFacultyInput = z.infer<typeof updateFacultySchema>;

export const createDepartmentSchema = z.object({
  facultyId: uuid,
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20).toUpperCase(),
});
export const updateDepartmentSchema = createDepartmentSchema.partial();
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;

export const createProgrammeSchema = z.object({
  departmentId: uuid,
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  degreeType: z.string().trim().min(2).max(60),
});
export const updateProgrammeSchema = createProgrammeSchema.partial();
export type CreateProgrammeInput = z.infer<typeof createProgrammeSchema>;
export type UpdateProgrammeInput = z.infer<typeof updateProgrammeSchema>;

export const createAcademicYearSchema = z.object({
  yearLabel: z.string().trim().min(4).max(30),
  startDate: isoDate,
  endDate: isoDate,
});
export const updateAcademicYearSchema = createAcademicYearSchema.partial();
export type CreateAcademicYearInput = z.infer<typeof createAcademicYearSchema>;
export type UpdateAcademicYearInput = z.infer<typeof updateAcademicYearSchema>;

export const createSemesterSchema = z.object({
  academicYearId: uuid,
  semesterNumber: z.coerce.number().int().min(1).max(4),
  startDate: isoDate,
  endDate: isoDate,
});
export const updateSemesterSchema = createSemesterSchema.partial();
export type CreateSemesterInput = z.infer<typeof createSemesterSchema>;
export type UpdateSemesterInput = z.infer<typeof updateSemesterSchema>;

// Student schemas
export const createStudentSchema = z.object({
  userId: uuid.optional(),
  email: z.string().trim().email().optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  registrationNo: z.string().trim().min(3).max(40),
  programmeId: uuid,
  currentYear: z.coerce.number().int().min(1).max(6).default(1),
  status: z.enum(['active', 'suspended', 'graduated', 'withdrawn']).default('active'),
});
export const updateStudentSchema = createStudentSchema.partial();
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

// Lecturer schemas
export const createLecturerSchema = z.object({
  userId: uuid.optional(),
  email: z.string().trim().email().optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  staffNo: z.string().trim().min(2).max(40).optional(),
  departmentId: uuid,
  title: z.string().trim().max(40).optional(),
});
export const updateLecturerSchema = createLecturerSchema.partial();
export type CreateLecturerInput = z.infer<typeof createLecturerSchema>;
export type UpdateLecturerInput = z.infer<typeof updateLecturerSchema>;

// Course schemas
export const createCourseSchema = z.object({
  courseCode: z.string().trim().min(3).max(20).toUpperCase(),
  title: z.string().trim().min(2).max(150),
  credits: z.coerce.number().int().min(1).max(30),
  departmentId: uuid,
});
export const updateCourseSchema = createCourseSchema.partial();
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

export const createCourseOfferingSchema = z.object({
  courseId: uuid,
  semesterId: uuid,
  lecturerId: uuid,
});
export type CreateCourseOfferingInput = z.infer<typeof createCourseOfferingSchema>;

export const createEnrolmentSchema = z.object({
  studentId: uuid,
  status: z.enum(['enrolled', 'dropped', 'completed']).default('enrolled'),
});
export type CreateEnrolmentInput = z.infer<typeof createEnrolmentSchema>;
