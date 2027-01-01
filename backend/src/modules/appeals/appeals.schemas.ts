import { z } from 'zod';
import { paginationSchema, uuid } from '@nsbm/shared';

export const APPEAL_STATUSES = [
  'submitted',
  'under_review',
  'info_requested',
  'approved',
  'rejected',
] as const;
export type AppealStatus = (typeof APPEAL_STATUSES)[number];

export const APPEAL_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;
export type AppealMimeType = (typeof APPEAL_MIME_TYPES)[number];

export const MAX_APPEAL_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export const appealAttachmentInputSchema = z.object({
  fileKey: z.string().trim().min(1).max(500),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(APPEAL_MIME_TYPES, {
    errorMap: () => ({
      message: 'Attachment mimeType must be application/pdf, image/jpeg, or image/png',
    }),
  }),
  sizeBytes: z.coerce
    .number()
    .int()
    .min(1, 'Attachment sizeBytes must be at least 1 byte')
    .max(
      MAX_APPEAL_ATTACHMENT_BYTES,
      `Attachment sizeBytes must not exceed ${MAX_APPEAL_ATTACHMENT_BYTES} bytes (10MB)`,
    ),
  checksum: z.string().trim().min(1).max(128),
});
export type AppealAttachmentInput = z.infer<typeof appealAttachmentInputSchema>;

export const createAppealSchema = z.object({
  resultId: uuid,
  appealType: z.string().trim().min(2).max(60),
  justification: z
    .string()
    .trim()
    .min(10, 'Justification must be at least 10 characters')
    .max(4000),
  attachments: z.array(appealAttachmentInputSchema).max(5).default([]),
});
export type CreateAppealInput = z.infer<typeof createAppealSchema>;

export const listAppealsQuerySchema = paginationSchema.extend({
  status: z.enum(APPEAL_STATUSES).optional(),
  appealType: z.string().trim().min(1).max(60).optional(),
});
export type ListAppealsQuery = z.infer<typeof listAppealsQuerySchema>;

export const reviewAppealSchema = z
  .object({
    action: z.enum(['start_review', 'request_info']).default('start_review'),
    reviewerId: uuid.optional(),
    message: z.string().trim().min(3).max(2000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'request_info' && !data.message) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'message is required when requesting additional info',
      });
    }
  });
export type ReviewAppealInput = z.infer<typeof reviewAppealSchema>;

export const decideAppealSchema = z
  .object({
    outcome: z.enum(['approved', 'rejected']),
    reason: z
      .string()
      .trim()
      .min(3, 'Decision reason must be at least 3 characters')
      .max(2000),
    newRawMark: z.coerce
      .number()
      .finite('newRawMark must be a finite number')
      .min(0, 'newRawMark must be at least 0')
      .max(100, 'newRawMark must not exceed 100')
      .optional(),
    scaleId: uuid.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.outcome === 'approved' && data.newRawMark === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newRawMark'],
        message: 'newRawMark is required when approving an appeal',
      });
    }
  });
export type DecideAppealInput = z.infer<typeof decideAppealSchema>;
