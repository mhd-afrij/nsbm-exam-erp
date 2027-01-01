import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { formatZodErrors } from '../users/zod-validation.pipe';
import {
  decryptCategorySecrets,
  encryptCategorySecrets,
  getCategoryDefinition,
  isSettingCategory,
  maskCategorySecrets,
  SETTING_CATEGORIES,
  SETTINGS_CATALOG,
  SettingCategory,
  stripCategorySecrets,
  validateMandatoryWorkflows,
} from './settings.catalog';
import { isEncryptedSecret, maskSecretValue } from './settings.crypto';
import {
  CreateGradeScaleInput,
  GradeScaleEntryInput,
  ListGradeScalesQuery,
  UpdateGradeScaleInput,
  UpsertSettingInput,
} from './settings.schemas';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- System Settings (Legacy & Core) ----

  async listSettings() {
    const rows = await this.prisma.systemSetting.findMany({
      where: { deletedAt: null },
      include: {
        updater: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: [{ key: 'asc' }, { effectiveFrom: 'desc' }],
    });

    return rows.map((row) => ({
      ...row,
      value: this.maskSettingValue(row.key, row.value),
    }));
  }

  async getSetting(key: string) {
    const setting = await this.prisma.systemSetting.findFirst({
      where: { key, deletedAt: null },
      include: {
        updater: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!setting) {
      throw new NotFoundException(`Setting ${key} not found`);
    }
    return {
      ...setting,
      value: this.maskSettingValue(setting.key, setting.value),
    };
  }

  async upsertSetting(
    key: string,
    input: UpsertSettingInput,
    updatedBy?: string,
  ) {
    const effectiveFrom = input.effectiveFrom
      ? new Date(input.effectiveFrom)
      : new Date();
    const jsonValue = input.value as Prisma.InputJsonValue;

    const existing = await this.prisma.systemSetting.findFirst({
      where: { key, effectiveFrom, deletedAt: null },
    });

    if (existing) {
      return this.prisma.systemSetting.update({
        where: { id: existing.id },
        data: {
          value: jsonValue,
          updatedBy: updatedBy ?? existing.updatedBy,
        },
      });
    }

    return this.prisma.systemSetting.create({
      data: {
        key,
        value: jsonValue,
        effectiveFrom,
        updatedBy: updatedBy ?? null,
      },
    });
  }

  // ---- Enterprise Categories, Versioning, Rollback, Export, System Info ----

  async getCategories() {
    const rows = await this.prisma.systemSetting.findMany({
      where: {
        key: { in: [...SETTING_CATEGORIES] },
        deletedAt: null,
      },
      include: {
        updater: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: { effectiveFrom: 'desc' },
    });

    const latestByCategory = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      if (!latestByCategory.has(row.key)) {
        latestByCategory.set(row.key, row);
      }
    }

    return SETTING_CATEGORIES.map((category) => {
      const def = SETTINGS_CATALOG[category];
      const stored = latestByCategory.get(category);
      const rawStored =
        stored && this.isPlainObject(stored.value)
          ? (stored.value as Record<string, unknown>)
          : {};
      const merged = {
        ...(def.defaults as Record<string, unknown>),
        ...rawStored,
      };
      const masked = maskCategorySecrets(category, merged);

      return {
        category,
        label: def.label,
        description: def.description,
        secretFields: [...def.secretFields],
        values: masked,
        isCustomized: Boolean(stored),
        versionId: stored?.id ?? null,
        effectiveFrom: stored?.effectiveFrom ?? null,
        updatedAt: stored?.updatedAt ?? null,
        updatedBy: stored?.updater ?? null,
      };
    });
  }

  async updateCategory(
    category: string,
    payload: unknown,
    updatedBy?: string,
    ipAddress?: string,
  ) {
    const def = getCategoryDefinition(category);
    const parsed = def.schema.safeParse(payload);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fields: formatZodErrors(parsed.error),
      });
    }

    const validatedValue = parsed.data as Record<string, unknown>;
    if (category === 'workflows') {
      validateMandatoryWorkflows(validatedValue);
    }

    const latest = await this.prisma.systemSetting.findFirst({
      where: { key: category, deletedAt: null },
      orderBy: { effectiveFrom: 'desc' },
    });

    const existingRaw =
      latest && this.isPlainObject(latest.value)
        ? (latest.value as Record<string, unknown>)
        : undefined;

    const encryptedValue = encryptCategorySecrets(
      category as SettingCategory,
      validatedValue,
      existingRaw,
    );

    const now = new Date();
    const effectiveFrom =
      latest && latest.effectiveFrom.getTime() >= now.getTime()
        ? new Date(latest.effectiveFrom.getTime() + 1)
        : now;

    const created = await this.prisma.systemSetting.create({
      data: {
        key: category,
        value: encryptedValue as Prisma.InputJsonValue,
        effectiveFrom,
        updatedBy: updatedBy ?? null,
      },
      include: {
        updater: { select: { id: true, email: true, fullName: true } },
      },
    });

    const maskedAfter = maskCategorySecrets(category, encryptedValue);
    const maskedBefore = existingRaw
      ? maskCategorySecrets(category, existingRaw)
      : undefined;

    await this.prisma.auditLog.create({
      data: {
        actorId: updatedBy ?? null,
        action: 'setting.category.update',
        entityType: 'SystemSetting',
        entityId: created.id,
        ...(maskedBefore !== undefined
          ? { before: maskedBefore as Prisma.InputJsonValue }
          : {}),
        after: maskedAfter as Prisma.InputJsonValue,
        ipAddress: ipAddress ?? null,
      },
    });

    return {
      category: def.key,
      label: def.label,
      description: def.description,
      secretFields: [...def.secretFields],
      values: maskedAfter,
      versionId: created.id,
      effectiveFrom: created.effectiveFrom,
      updatedAt: created.updatedAt,
      updatedBy: created.updater,
    };
  }

  async getSettingHistory(key: string) {
    const versions = await this.prisma.systemSetting.findMany({
      where: { key, deletedAt: null },
      include: {
        updater: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: { effectiveFrom: 'desc' },
    });

    return {
      key,
      total: versions.length,
      versions: versions.map((v) => ({
        ...v,
        value: this.maskSettingValue(key, v.value),
      })),
    };
  }

  async rollbackSetting(
    key: string,
    versionId: string,
    updatedBy?: string,
    ipAddress?: string,
  ) {
    const target = await this.prisma.systemSetting.findFirst({
      where: { id: versionId, key, deletedAt: null },
    });
    if (!target) {
      throw new NotFoundException(
        `Setting version ${versionId} for key ${key} not found`,
      );
    }

    const latest = await this.prisma.systemSetting.findFirst({
      where: { key, deletedAt: null },
      orderBy: { effectiveFrom: 'desc' },
    });

    const now = new Date();
    const effectiveFrom =
      latest && latest.effectiveFrom.getTime() >= now.getTime()
        ? new Date(latest.effectiveFrom.getTime() + 1)
        : now;

    const created = await this.prisma.systemSetting.create({
      data: {
        key,
        value: target.value as Prisma.InputJsonValue,
        effectiveFrom,
        updatedBy: updatedBy ?? null,
      },
      include: {
        updater: { select: { id: true, email: true, fullName: true } },
      },
    });

    const maskedBefore = latest
      ? this.maskSettingValue(key, latest.value)
      : undefined;
    const maskedAfter = this.maskSettingValue(key, created.value);

    await this.prisma.auditLog.create({
      data: {
        actorId: updatedBy ?? null,
        action: 'setting.rollback',
        entityType: 'SystemSetting',
        entityId: created.id,
        ...(maskedBefore !== undefined
          ? { before: maskedBefore as Prisma.InputJsonValue }
          : {}),
        after: {
          rolledBackToVersionId: versionId,
          value: maskedAfter,
        } as Prisma.InputJsonValue,
        ipAddress: ipAddress ?? null,
      },
    });

    return {
      ...created,
      rolledBackFromVersionId: versionId,
      value: maskedAfter,
    };
  }

  async getSystemInfo() {
    let dbStatus: 'connected' | 'error' = 'connected';
    let dbLatencyMs = 0;

    const start = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - start;
    } catch {
      dbStatus = 'error';
      dbLatencyMs = Date.now() - start;
    }

    const settingsCount = await this.prisma.systemSetting.count({
      where: { deletedAt: null },
    });

    return {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryUsage: process.memoryUsage(),
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
      },
      settingsCount,
      timestamp: new Date().toISOString(),
    };
  }

  async exportSettings(categories?: string[]) {
    const targetCategories: SettingCategory[] = categories?.length
      ? categories.map((c) => getCategoryDefinition(c).key)
      : [...SETTING_CATEGORIES];

    const rows = await this.prisma.systemSetting.findMany({
      where: {
        key: { in: targetCategories },
        deletedAt: null,
      },
      orderBy: { effectiveFrom: 'desc' },
    });

    const latestByCategory = new Map<string, Record<string, unknown>>();
    for (const row of rows) {
      if (!latestByCategory.has(row.key) && this.isPlainObject(row.value)) {
        latestByCategory.set(row.key, row.value as Record<string, unknown>);
      }
    }

    const snapshot: Record<string, Record<string, unknown>> = {};
    for (const category of targetCategories) {
      const def = SETTINGS_CATALOG[category];
      const stored = latestByCategory.get(category) ?? {};
      const merged = {
        ...(def.defaults as Record<string, unknown>),
        ...stored,
      };
      snapshot[category] = stripCategorySecrets(category, merged);
    }

    return {
      exportedAt: new Date().toISOString(),
      version: 1,
      categories: snapshot,
    };
  }

  /**
   * Returns the effective decrypted configuration for a given key,
   * falling back to `fallback` if no persisted setting exists.
   */
  async getEffectiveValue<T>(key: string, fallback: T): Promise<T> {
    const setting = await this.prisma.systemSetting.findFirst({
      where: { key, deletedAt: null },
      orderBy: { effectiveFrom: 'desc' },
    });

    if (!setting) {
      return fallback;
    }

    if (isSettingCategory(key) && this.isPlainObject(setting.value)) {
      const def = SETTINGS_CATALOG[key];
      const merged = {
        ...(def.defaults as Record<string, unknown>),
        ...(setting.value as Record<string, unknown>),
      };
      return decryptCategorySecrets(key, merged) as T;
    }

    if (isEncryptedSecret(setting.value)) {
      return decryptCategorySecrets(key, { value: setting.value }).value as T;
    }

    return setting.value as T;
  }

  // ---- Grade Scales ----

  async listGradeScales(query: ListGradeScalesQuery) {
    const { page, pageSize } = query;
    const where = { deletedAt: null };
    const [data, total] = await Promise.all([
      this.prisma.gradeScale.findMany({
        where,
        include: {
          entries: {
            where: { deletedAt: null },
            orderBy: { minMark: 'desc' },
          },
        },
        orderBy: [{ validFrom: 'desc' }, { versionNo: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.gradeScale.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getGradeScale(id: string) {
    const scale = await this.prisma.gradeScale.findFirst({
      where: { id, deletedAt: null },
      include: {
        entries: {
          where: { deletedAt: null },
          orderBy: { minMark: 'desc' },
        },
      },
    });
    if (!scale) {
      throw new NotFoundException(`GradeScale ${id} not found`);
    }
    return scale;
  }

  async createGradeScale(input: CreateGradeScaleInput, createdBy: string) {
    this.validateEntries(input.entries);

    const validFrom = new Date(input.validFrom);
    const validTo = input.validTo ? new Date(input.validTo) : null;
    if (validTo && validFrom >= validTo) {
      throw new BadRequestException('validFrom must be before validTo');
    }

    const dup = await this.prisma.gradeScale.findFirst({
      where: {
        name: input.name,
        versionNo: input.versionNo,
        deletedAt: null,
      },
    });
    if (dup) {
      throw new ConflictException(
        `GradeScale ${input.name} v${input.versionNo} already exists`,
      );
    }

    return this.prisma.gradeScale.create({
      data: {
        name: input.name,
        versionNo: input.versionNo,
        validFrom,
        validTo,
        createdBy,
        entries: {
          create: input.entries.map((e) => ({
            gradeLetter: e.gradeLetter,
            minMark: e.minMark,
            maxMark: e.maxMark,
            gradePoints: e.gradePoints,
          })),
        },
      },
      include: {
        entries: { where: { deletedAt: null }, orderBy: { minMark: 'desc' } },
      },
    });
  }

  async updateGradeScale(id: string, input: UpdateGradeScaleInput) {
    const existing = await this.getGradeScale(id);

    const validFrom = input.validFrom
      ? new Date(input.validFrom)
      : existing.validFrom;
    const validTo =
      input.validTo === undefined
        ? existing.validTo
        : input.validTo === null
          ? null
          : new Date(input.validTo);
    if (validTo && validFrom >= validTo) {
      throw new BadRequestException('validFrom must be before validTo');
    }

    if (input.entries) {
      this.validateEntries(input.entries);
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (input.entries) {
        await tx.gradeScaleEntry.deleteMany({ where: { gradeScaleId: id } });
        await tx.gradeScaleEntry.createMany({
          data: input.entries.map((e) => ({
            gradeScaleId: id,
            gradeLetter: e.gradeLetter,
            minMark: e.minMark,
            maxMark: e.maxMark,
            gradePoints: e.gradePoints,
          })),
        });
      }

      return tx.gradeScale.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.validFrom !== undefined ? { validFrom } : {}),
          ...(input.validTo !== undefined ? { validTo } : {}),
        },
        include: {
          entries: { where: { deletedAt: null }, orderBy: { minMark: 'desc' } },
        },
      });
    });
  }

  async deleteGradeScale(id: string) {
    await this.getGradeScale(id);
    await this.prisma.gradeScale.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  private validateEntries(entries: GradeScaleEntryInput[]) {
    const letters = new Set<string>();
    for (const entry of entries) {
      if (letters.has(entry.gradeLetter)) {
        throw new BadRequestException(
          `Duplicate gradeLetter ${entry.gradeLetter}`,
        );
      }
      letters.add(entry.gradeLetter);
    }

    const sorted = [...entries].sort((a, b) => a.minMark - b.minMark);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].minMark <= sorted[i - 1].maxMark) {
        throw new BadRequestException(
          `Overlapping mark ranges between ${sorted[i - 1].gradeLetter} and ${sorted[i].gradeLetter}`,
        );
      }
    }
  }

  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private maskSettingValue(key: string, value: unknown): unknown {
    if (this.isPlainObject(value)) {
      return maskCategorySecrets(key, value);
    }
    if (isEncryptedSecret(value)) {
      return maskSecretValue(value);
    }
    return value;
  }
}
