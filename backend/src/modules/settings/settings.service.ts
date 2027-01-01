import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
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

  // ---- System Settings ----

  async listSettings() {
    return this.prisma.systemSetting.findMany({
      where: { deletedAt: null },
      include: {
        updater: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: [{ key: 'asc' }, { effectiveFrom: 'desc' }],
    });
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
    return setting;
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
}
