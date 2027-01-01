import { z } from 'zod';
import { paginationSchema, uuid } from '@nsbm/shared';

export const GRADE_SHEET_STATUSES = [
  'draft',
  'submitted',
  'verified',
  'approved',
  'locked',
] as const;
export type GradeSheetStatus = (typeof GRADE_SHEET_STATUSES)[number];

export const VERIFICATION_DECISIONS = [
  'verified',
  'rejected',
  'changes_requested',
] as const;
export type VerificationDecision = (typeof VERIFICATION_DECISIONS)[number];

export const APPROVAL_DECISIONS = ['approved', 'rejected'] as const;
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

export const listGradeSheetsQuerySchema = paginationSchema.extend({
  courseOfferingId: uuid.optional(),
  examSessionId: uuid.optional(),
  status: z.enum(GRADE_SHEET_STATUSES).optional(),
});
export type ListGradeSheetsQuery = z.infer<typeof listGradeSheetsQuerySchema>;

export const createOrGetGradeSheetSchema = z.object({
  courseOfferingId: uuid,
  examSessionId: uuid,
});
export type CreateOrGetGradeSheetInput = z.infer<
  typeof createOrGetGradeSheetSchema
>;

export const gradeSheetRowInputSchema = z.object({
  studentId: uuid,
  rawMark: z.coerce
    .number()
    .finite('rawMark must be a finite number')
    .min(0, 'rawMark must be at least 0')
    .max(100, 'rawMark must not exceed 100'),
});
export type GradeSheetRowInput = z.infer<typeof gradeSheetRowInputSchema>;

export const saveGradeSheetRowsSchema = z.union([
  z.object({
    scaleId: uuid.optional(),
    rows: z
      .array(gradeSheetRowInputSchema)
      .min(1, 'At least one grade row is required'),
  }),
  gradeSheetRowInputSchema.extend({
    scaleId: uuid.optional(),
  }),
]);
export type SaveGradeSheetRowsInput = z.infer<typeof saveGradeSheetRowsSchema>;

export const verifyGradeSheetSchema = z.object({
  decision: z.enum(VERIFICATION_DECISIONS).default('verified'),
  comment: z.string().trim().max(2000).optional(),
});
export type VerifyGradeSheetInput = z.infer<typeof verifyGradeSheetSchema>;

export const approveGradeSheetSchema = z.object({
  decision: z.enum(APPROVAL_DECISIONS).default('approved'),
  comment: z.string().trim().max(2000).optional(),
});
export type ApproveGradeSheetInput = z.infer<typeof approveGradeSheetSchema>;

export const createCorrectionSchema = z.union([
  z.object({
    reason: z
      .string()
      .trim()
      .min(3, 'Correction reason must be at least 3 characters')
      .max(2000),
    requestedBy: uuid.optional(),
    scaleId: uuid.optional(),
    rows: z
      .array(gradeSheetRowInputSchema)
      .min(1, 'At least one corrected row is required'),
  }),
  gradeSheetRowInputSchema.extend({
    reason: z
      .string()
      .trim()
      .min(3, 'Correction reason must be at least 3 characters')
      .max(2000),
    requestedBy: uuid.optional(),
    scaleId: uuid.optional(),
  }),
]);
export type CreateCorrectionInput = z.infer<typeof createCorrectionSchema>;

export const calculateGpaSchema = z.object({
  studentId: uuid,
  semesterId: uuid,
  scaleId: uuid.optional(),
});
export type CalculateGpaInput = z.infer<typeof calculateGpaSchema>;
