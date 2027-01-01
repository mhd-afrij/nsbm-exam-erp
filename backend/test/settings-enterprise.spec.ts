jest.mock(
  '../src/prisma/prisma.service',
  () => ({
    PrismaService: class PrismaService {},
  }),
  { virtual: true },
);

import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../src/common/guards/permissions.guard';
import {
  MANDATORY_WORKFLOW_STAGES,
  SETTING_CATEGORIES,
  SETTINGS_CATALOG,
} from '../src/modules/settings/settings.catalog';
import { SettingsController } from '../src/modules/settings/settings.controller';
import {
  MASKED_SECRET,
  decryptSecret,
  encryptSecret,
  isEncryptedSecret,
} from '../src/modules/settings/settings.crypto';
import { SettingsService } from '../src/modules/settings/settings.service';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const VER_1_ID = '22222222-2222-4222-8222-222222222222';
const VER_2_ID = '33333333-3333-4333-8333-333333333333';
const VER_3_ID = '44444444-4444-4444-8444-444444444444';

function createInMemoryPrisma() {
  const settingsStore: Array<{
    id: string;
    key: string;
    value: unknown;
    effectiveFrom: Date;
    updatedBy: string | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    updater?: { id: string; email: string; fullName: string } | null;
  }> = [];

  const auditLogs: Array<Record<string, unknown>> = [];
  let seq = 0;
  const generatedIds = [VER_1_ID, VER_2_ID, VER_3_ID];

  const prisma: Record<string, any> = {
    _settingsStore: settingsStore,
    _auditLogs: auditLogs,
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    systemSetting: {
      findMany: jest.fn().mockImplementation(async (args: any = {}) => {
        const where = args.where ?? {};
        let rows = settingsStore.filter((r) => r.deletedAt === null);
        if (where.key) {
          if (typeof where.key === 'string') {
            rows = rows.filter((r) => r.key === where.key);
          } else if (Array.isArray(where.key.in)) {
            rows = rows.filter((r) => where.key.in.includes(r.key));
          }
        }
        return [...rows].sort(
          (a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime(),
        );
      }),
      findFirst: jest.fn().mockImplementation(async (args: any = {}) => {
        const where = args.where ?? {};
        let rows = settingsStore.filter((r) => r.deletedAt === null);
        if (where.id) rows = rows.filter((r) => r.id === where.id);
        if (where.key) rows = rows.filter((r) => r.key === where.key);
        rows.sort(
          (a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime(),
        );
        return rows[0] ?? null;
      }),
      create: jest.fn().mockImplementation(async (args: any) => {
        const id =
          generatedIds[seq] ?? `00000000-0000-4000-8000-00000000000${seq}`;
        seq += 1;
        const now = new Date();
        const row = {
          id,
          key: args.data.key,
          value: args.data.value,
          effectiveFrom: args.data.effectiveFrom ?? now,
          updatedBy: args.data.updatedBy ?? null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          updater: args.data.updatedBy
            ? {
                id: args.data.updatedBy,
                email: 'admin@nsbm.ac.lk',
                fullName: 'Admin User',
              }
            : null,
        };
        settingsStore.push(row);
        return row;
      }),
      update: jest.fn().mockImplementation(async (args: any) => {
        const row = settingsStore.find((r) => r.id === args.where.id);
        if (!row) throw new Error('Not found');
        Object.assign(row, args.data, { updatedAt: new Date() });
        return row;
      }),
      count: jest.fn().mockImplementation(async () => {
        return settingsStore.filter((r) => r.deletedAt === null).length;
      }),
    },
    auditLog: {
      create: jest.fn().mockImplementation(async (args: any) => {
        auditLogs.push(args.data);
        return { id: 'audit-1', ...args.data };
      }),
    },
    gradeScale: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
  };

  return prisma;
}

describe('Enterprise Settings Module', () => {
  describe('Secret Encryption & Masking (settings.crypto.ts)', () => {
    it('encrypts and decrypts secrets with AES-256-GCM', () => {
      const secret = 'smtp-super-secret-password-2027!';
      const encrypted = encryptSecret(secret);

      expect(encrypted).not.toBe(secret);
      expect(isEncryptedSecret(encrypted)).toBe(true);
      expect(decryptSecret(encrypted)).toBe(secret);
    });

    it('never stores plain-text secrets and masks them on read and export', async () => {
      const prisma = createInMemoryPrisma();
      const service = new SettingsService(prisma as any);

      const emailPayload = {
        ...SETTINGS_CATALOG.email.defaults,
        smtpPassword: 'my-real-smtp-password',
      };

      const updated = await service.updateCategory(
        'email',
        emailPayload,
        USER_ID,
        '127.0.0.1',
      );

      // Response masks secret
      expect(updated.values.smtpPassword).toBe(MASKED_SECRET);

      // Persisted DB value is encrypted, never plain-text
      const storedRow = prisma._settingsStore[0];
      expect(storedRow.value.smtpPassword).not.toBe('my-real-smtp-password');
      expect(isEncryptedSecret(storedRow.value.smtpPassword)).toBe(true);

      // Audit log masks secret
      expect(prisma._auditLogs[0].after.smtpPassword).toBe(MASKED_SECRET);

      // getCategories masks secret
      const categories = await service.getCategories();
      const emailCat = categories.find((c) => c.category === 'email');
      expect(emailCat?.values.smtpPassword).toBe(MASKED_SECRET);

      // Updating another field while sending MASKED_SECRET preserves existing encrypted secret
      await service.updateCategory(
        'email',
        {
          ...SETTINGS_CATALOG.email.defaults,
          smtpPort: 465,
          smtpPassword: MASKED_SECRET,
        },
        USER_ID,
      );

      // getEffectiveValue decrypts for internal service use
      const effective = await service.getEffectiveValue(
        'email',
        SETTINGS_CATALOG.email.defaults,
      );
      expect(effective.smtpPort).toBe(465);
      expect(effective.smtpPassword).toBe('my-real-smtp-password');

      // exportSettings strips secrets completely
      const exported = await service.exportSettings(['email']);
      expect(exported.categories.email.smtpPort).toBe(465);
      expect(exported.categories.email.smtpPassword).toBeUndefined();
    });
  });

  describe('Category CRUD & Effective Values', () => {
    it('returns all 21 categories with defaults and supports updating', async () => {
      const prisma = createInMemoryPrisma();
      const service = new SettingsService(prisma as any);

      const categories = await service.getCategories();
      expect(categories).toHaveLength(21);
      for (const catKey of SETTING_CATEGORIES) {
        expect(categories.some((c) => c.category === catKey)).toBe(true);
      }

      // Fallback when not persisted
      const fallback = await service.getEffectiveValue('general', {
        systemName: 'Fallback',
      });
      expect(fallback.systemName).toBe('Fallback');

      // Update category
      const updated = await service.updateCategory(
        'general',
        {
          ...SETTINGS_CATALOG.general.defaults,
          systemName: 'NSBM Exam Portal',
          maintenanceMode: true,
        },
        USER_ID,
      );
      expect(updated.values.systemName).toBe('NSBM Exam Portal');
      expect(updated.values.maintenanceMode).toBe(true);

      // Rejects invalid category payload
      await expect(
        service.updateCategory(
          'general',
          { ...SETTINGS_CATALOG.general.defaults, supportEmail: 'not-an-email' },
          USER_ID,
        ),
      ).rejects.toThrow(BadRequestException);

      // Rejects unknown category
      await expect(
        service.updateCategory('nonExistentCategory', {}, USER_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Version History & Rollback', () => {
    it('tracks version history and rolls back to a prior version with audit log', async () => {
      const prisma = createInMemoryPrisma();
      const service = new SettingsService(prisma as any);

      const v1 = await service.updateCategory(
        'academic',
        { ...SETTINGS_CATALOG.academic.defaults, attendanceThresholdPercent: 75 },
        USER_ID,
      );
      const v2 = await service.updateCategory(
        'academic',
        { ...SETTINGS_CATALOG.academic.defaults, attendanceThresholdPercent: 85 },
        USER_ID,
      );

      expect(v1.versionId).toBe(VER_1_ID);
      expect(v2.versionId).toBe(VER_2_ID);

      const history = await service.getSettingHistory('academic');
      expect(history.total).toBe(2);
      expect(history.versions[0].id).toBe(VER_2_ID);
      expect(history.versions[1].id).toBe(VER_1_ID);

      const rolledBack = await service.rollbackSetting(
        'academic',
        VER_1_ID,
        USER_ID,
      );
      expect(rolledBack.id).toBe(VER_3_ID);
      expect((rolledBack.value as any).attendanceThresholdPercent).toBe(75);
      expect(prisma._auditLogs).toHaveLength(3);
      expect(prisma._auditLogs[2].action).toBe('setting.rollback');

      await expect(
        service.rollbackSetting(
          'academic',
          '99999999-9999-4999-8999-999999999999',
          USER_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Mandatory Workflow Bypass Rejection', () => {
    it.each([...MANDATORY_WORKFLOW_STAGES])(
      'rejects disabling or bypassing mandatory stage "%s"',
      async (stage) => {
        const prisma = createInMemoryPrisma();
        const service = new SettingsService(prisma as any);

        const baseWorkflows = JSON.parse(
          JSON.stringify(SETTINGS_CATALOG.workflows.defaults),
        );

        // Attempt to disable
        baseWorkflows[stage].enabled = false;
        await expect(
          service.updateCategory('workflows', baseWorkflows, USER_ID),
        ).rejects.toThrow(BadRequestException);

        // Attempt to mark non-mandatory
        baseWorkflows[stage].enabled = true;
        baseWorkflows[stage].mandatory = false;
        await expect(
          service.updateCategory('workflows', baseWorkflows, USER_ID),
        ).rejects.toThrow(BadRequestException);

        // Attempt to bypass
        baseWorkflows[stage].mandatory = true;
        baseWorkflows[stage].bypass = true;
        await expect(
          service.updateCategory('workflows', baseWorkflows, USER_ID),
        ).rejects.toThrow(BadRequestException);
      },
    );
  });

  describe('Grading Range Overlap Rejection', () => {
    it('rejects grade scales with overlapping mark ranges', async () => {
      const prisma = createInMemoryPrisma();
      const service = new SettingsService(prisma as any);

      await expect(
        service.createGradeScale(
          {
            name: 'NSBM 4.0',
            versionNo: 1,
            validFrom: '2027-01-01',
            entries: [
              { gradeLetter: 'A', minMark: 75, maxMark: 100, gradePoints: 4.0 },
              { gradeLetter: 'B', minMark: 65, maxMark: 80, gradePoints: 3.0 },
            ],
          },
          USER_ID,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('System Info', () => {
    it('returns runtime metrics, DB health check, and settings count', async () => {
      const prisma = createInMemoryPrisma();
      const service = new SettingsService(prisma as any);

      await service.updateCategory(
        'general',
        SETTINGS_CATALOG.general.defaults,
        USER_ID,
      );

      const info = await service.getSystemInfo();
      expect(info.nodeVersion).toBe(process.version);
      expect(info.database.status).toBe('connected');
      expect(info.settingsCount).toBe(1);
      expect(typeof info.uptimeSeconds).toBe('number');
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('Permission Enforcement', () => {
    function createGuardContext(
      handlerName: keyof SettingsController,
      user: { roles: string[]; permissions: string[] },
    ): ExecutionContext {
      return {
        getHandler: () => SettingsController.prototype[handlerName],
        getClass: () => SettingsController,
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'GET',
            headers: {},
            cookies: {},
            user,
          }),
        }),
      } as unknown as ExecutionContext;
    }

    it('denies access without settings.manage and allows with settings.manage or SUPER_ADMIN', async () => {
      const guard = new PermissionsGuard(new Reflector(), {} as any);

      const unauthorizedCtx = createGuardContext('getCategories', {
        roles: ['LECTURER'],
        permissions: ['courses.read'],
      });
      await expect(guard.canActivate(unauthorizedCtx)).rejects.toThrow(
        ForbiddenException,
      );

      const authorizedCtx = createGuardContext('getCategories', {
        roles: ['EXAM_ADMIN'],
        permissions: ['settings.manage'],
      });
      await expect(guard.canActivate(authorizedCtx)).resolves.toBe(true);

      const superAdminCtx = createGuardContext('updateCategory', {
        roles: ['SUPER_ADMIN'],
        permissions: [],
      });
      await expect(guard.canActivate(superAdminCtx)).resolves.toBe(true);
    });
  });
});
