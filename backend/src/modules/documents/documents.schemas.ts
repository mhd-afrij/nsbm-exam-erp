import { z } from 'zod';
import { paginationSchema } from '@nsbm/shared';

export const TRANSCRIPT_REQUEST_STATUSES = [
  'requested',
  'processing',
  'issued',
  'rejected',
] as const;
export type TranscriptRequestStatus =
  (typeof TRANSCRIPT_REQUEST_STATUSES)[number];

export const createTranscriptRequestSchema = z.object({
  purpose: z.string().trim().max(500).optional(),
});
export type CreateTranscriptRequestInput = z.infer<
  typeof createTranscriptRequestSchema
>;

export const listTranscriptRequestsQuerySchema = paginationSchema.extend({
  status: z.enum(TRANSCRIPT_REQUEST_STATUSES).optional(),
});
export type ListTranscriptRequestsQuery = z.infer<
  typeof listTranscriptRequestsQuerySchema
>;

export const issueTranscriptSchema = z.object({
  expiresInSeconds: z.coerce
    .number()
    .int()
    .min(60)
    .max(60 * 60 * 24 * 30)
    .default(60 * 60 * 24 * 7),
});
export type IssueTranscriptInput = z.infer<typeof issueTranscriptSchema>;

export const downloadTranscriptQuerySchema = z.object({
  token: z.string().trim().min(1).optional(),
});
export type DownloadTranscriptQuery = z.infer<
  typeof downloadTranscriptQuerySchema
>;
