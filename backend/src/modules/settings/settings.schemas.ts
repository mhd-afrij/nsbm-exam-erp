import { z } from 'zod';
import { isoDate, paginationSchema } from '@nsbm/shared';

export const upsertSettingSchema = z.object({
  value: z.unknown().refine((v) => v !== undefined, 'value is required'),
  effectiveFrom: z.string().datetime({ offset: true }).optional(),
});
export type UpsertSettingInput = z.infer<typeof upsertSettingSchema>;

export const rollbackSettingSchema = z.object({
  versionId: z.string().uuid(),
});
export type RollbackSettingInput = z.infer<typeof rollbackSettingSchema>;

export const exportSettingsSchema = z.object({
  categories: z.array(z.string().trim().min(1)).optional(),
});
export type ExportSettingsInput = z.infer<typeof exportSettingsSchema>;

export const gradeScaleEntryInputSchema = z
  .object({
    gradeLetter: z.string().trim().min(1).max(10),
    minMark: z.coerce.number().min(0).max(100),
    maxMark: z.coerce.number().min(0).max(100),
    gradePoints: z.coerce.number().min(0).max(4),
  })
  .refine((e) => e.minMark <= e.maxMark, {
    message: 'minMark must be less than or equal to maxMark',
    path: ['minMark'],
  });
export type GradeScaleEntryInput = z.infer<typeof gradeScaleEntryInputSchema>;

export const createGradeScaleSchema = z.object({
  name: z.string().trim().min(2).max(120),
  versionNo: z.coerce.number().int().min(1).default(1),
  validFrom: isoDate,
  validTo: isoDate.nullable().optional(),
  entries: z.array(gradeScaleEntryInputSchema).min(1),
});
export type CreateGradeScaleInput = z.infer<typeof createGradeScaleSchema>;

export const updateGradeScaleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  validFrom: isoDate.optional(),
  validTo: isoDate.nullable().optional(),
  entries: z.array(gradeScaleEntryInputSchema).min(1).optional(),
});
export type UpdateGradeScaleInput = z.infer<typeof updateGradeScaleSchema>;

export const listGradeScalesQuerySchema = paginationSchema;
export type ListGradeScalesQuery = z.infer<typeof listGradeScalesQuerySchema>;
