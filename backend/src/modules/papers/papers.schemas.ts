import { z } from 'zod';
import { paginationSchema, uuid } from '@nsbm/shared';

export const PAPER_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'printed',
] as const;
export type PaperStatus = (typeof PAPER_STATUSES)[number];

export const PAPER_REVIEW_DECISIONS = ['approved', 'changes_requested'] as const;
export type PaperReviewDecision = (typeof PAPER_REVIEW_DECISIONS)[number];

export const PAPER_APPROVAL_DECISIONS = ['approved', 'rejected'] as const;
export type PaperApprovalDecision = (typeof PAPER_APPROVAL_DECISIONS)[number];

export const ALLOWED_PAPER_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;
export type AllowedPaperMimeType = (typeof ALLOWED_PAPER_MIME_TYPES)[number];

export const MAX_PAPER_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const fileMetadataFields = {
  fileKey: z.string().trim().min(1, 'fileKey is required').max(500),
  checksum: z.string().trim().min(8, 'checksum is required').max(128),
  fileName: z.string().trim().min(1).max(255).optional(),
  mimeType: z.enum(ALLOWED_PAPER_MIME_TYPES, {
    errorMap: () => ({
      message: 'Only PDF or DOCX files are allowed',
    }),
  }),
  fileSizeBytes: z.coerce
    .number()
    .int()
    .min(1, 'fileSizeBytes must be greater than 0')
    .max(MAX_PAPER_FILE_SIZE_BYTES, 'File size must not exceed 10 MB'),
};

export const listPapersQuerySchema = paginationSchema.extend({
  courseOfferingId: uuid.optional(),
  examScheduleId: uuid.optional(),
  status: z.enum(PAPER_STATUSES).optional(),
});
export type ListPapersQuery = z.infer<typeof listPapersQuerySchema>;

export const createPaperSchema = z.object({
  courseOfferingId: uuid,
  examScheduleId: uuid,
  ...fileMetadataFields,
});
export type CreatePaperInput = z.infer<typeof createPaperSchema>;

export const submitPaperVersionSchema = z.object({
  ...fileMetadataFields,
});
export type SubmitPaperVersionInput = z.infer<typeof submitPaperVersionSchema>;

export const reviewPaperSchema = z.object({
  decision: z.enum(PAPER_REVIEW_DECISIONS),
  comment: z.string().trim().max(2000).optional(),
  paperVersionId: uuid.optional(),
});
export type ReviewPaperInput = z.infer<typeof reviewPaperSchema>;

export const approvePaperSchema = z.object({
  decision: z.enum(PAPER_APPROVAL_DECISIONS).default('approved'),
  comment: z.string().trim().max(2000).optional(),
  paperVersionId: uuid.optional(),
});
export type ApprovePaperInput = z.infer<typeof approvePaperSchema>;

export const printAuthoriseSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(10000),
});
export type PrintAuthoriseInput = z.infer<typeof printAuthoriseSchema>;

export const listPastPapersQuerySchema = paginationSchema.extend({
  courseId: uuid.optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  search: z.string().trim().optional(),
});
export type ListPastPapersQuery = z.infer<typeof listPastPapersQuerySchema>;
