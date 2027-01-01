import { apiDelete, apiGet, apiPatch, apiPost, apiPut, buildQuery } from '@/lib/api-client';
import type { Role, Permission } from '@nsbm/shared';
import type {
  ActiveSession,
  AuditLogEntry,
  CategorySettingsMap,
  GradeBand,
  GradeScaleVersion,
  LoginHistoryEntry,
  NotificationDeliveryLog,
  RoleDefinition,
  SettingHistoryEntry,
  SettingsExportSnapshot,
  SettingsUser,
  SystemInfoResponse,
} from '../types/settings.types';

function unwrapItems<T>(res: { items?: T[]; data?: T[] } | T[]): T[] {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.items)) return res.items;
  if (Array.isArray(res?.data)) return res.data;
  return [];
}

interface BackendCategoryItem {
  category: string;
  values: Record<string, unknown>;
}

interface BackendGradeScale {
  id: string;
  name: string;
  versionNo?: number;
  version?: number;
  validFrom?: string;
  validTo?: string | null;
  isActive?: boolean;
  createdAt?: string;
  entries?: Array<{
    gradeLetter: string;
    minMark: number | string;
    maxMark: number | string;
    gradePoints: number | string;
  }>;
  bands?: GradeBand[];
}

export const settingsService = {
  async getCategories(): Promise<CategorySettingsMap> {
    const res = await apiGet<
      | BackendCategoryItem[]
      | CategorySettingsMap
      | { categories?: CategorySettingsMap; items?: Array<{ key: string; category?: string; value: unknown }> }
    >('/api/v1/settings/categories');

    if (Array.isArray(res)) {
      const grouped: CategorySettingsMap = {};
      for (const item of res) {
        if (item?.category && item.values && typeof item.values === 'object') {
          grouped[item.category] = item.values;
        }
      }
      return grouped;
    }
    if (res && typeof res === 'object' && 'categories' in res && res.categories) {
      return res.categories as CategorySettingsMap;
    }
    if (res && typeof res === 'object' && 'items' in res && Array.isArray(res.items)) {
      const grouped: CategorySettingsMap = {};
      for (const item of res.items) {
        const cat = item.category ?? 'general';
        grouped[cat] = grouped[cat] ?? {};
        grouped[cat][item.key] = item.value;
      }
      return grouped;
    }
    return (res as CategorySettingsMap) ?? {};
  },

  async updateCategory(category: string, values: Record<string, unknown>): Promise<Record<string, unknown>> {
    const res = await apiPut<{ values?: Record<string, unknown> } & Record<string, unknown>>(
      `/api/v1/settings/category/${encodeURIComponent(category)}`,
      values,
    );
    return res?.values ?? res;
  },

  async getSettingHistory(key: string): Promise<SettingHistoryEntry[]> {
    const res = await apiGet<{ items?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(
      `/api/v1/settings/${encodeURIComponent(key)}/history`,
    );
    return unwrapItems(res).map((item) => {
      const updater = item.updater as { fullName?: string; email?: string } | undefined;
      return {
        id: String(item.id ?? ''),
        key: String(item.key ?? key),
        previousValue: item.previousValue ?? null,
        newValue: item.newValue ?? item.value,
        changedBy: String(
          item.changedBy ?? updater?.fullName ?? updater?.email ?? 'System',
        ),
        changedAt: String(
          item.changedAt ?? item.effectiveFrom ?? item.updatedAt ?? new Date().toISOString(),
        ),
        reason: item.reason ? String(item.reason) : undefined,
      };
    });
  },

  async rollbackSetting(key: string, historyId: string, _reason?: string): Promise<void> {
    await apiPost(`/api/v1/settings/${encodeURIComponent(key)}/rollback`, {
      versionId: historyId,
    });
  },

  async getSystemInfo(): Promise<SystemInfoResponse> {
    const raw = await apiGet<Record<string, unknown>>('/api/v1/settings/system-info');
    const db = (raw.database as { status?: string; latencyMs?: number } | undefined) ?? {
      status: 'connected',
    };
    return {
      status:
        typeof raw.status === 'string'
          ? (raw.status as SystemInfoResponse['status'])
          : db.status === 'connected'
            ? 'healthy'
            : 'degraded',
      version: String(raw.version ?? raw.nodeVersion ?? 'v22'),
      environment: String(raw.environment ?? raw.platform ?? 'node'),
      uptimeSeconds: Number(raw.uptimeSeconds ?? 0),
      database: {
        status: db.status ?? 'connected',
        latencyMs: db.latencyMs,
      },
      storage: (raw.storage as SystemInfoResponse['storage']) ?? {
        status: 'ready',
      },
      timestamp: String(raw.timestamp ?? new Date().toISOString()),
    };
  },

  async exportSettings(): Promise<SettingsExportSnapshot> {
    return apiPost<SettingsExportSnapshot>('/api/v1/settings/export', {});
  },

  async listGradeScales(): Promise<GradeScaleVersion[]> {
    const res = await apiGet<{ items?: BackendGradeScale[]; data?: BackendGradeScale[] } | BackendGradeScale[]>(
      '/api/v1/grade-scales',
    );
    return unwrapItems(res).map((s) => ({
      id: s.id,
      name: s.name,
      version: s.version ?? s.versionNo,
      isActive: s.isActive ?? !s.validTo,
      createdAt: s.createdAt,
      bands:
        s.bands ??
        (s.entries ?? []).map((e) => ({
          grade: e.gradeLetter,
          minMark: Number(e.minMark),
          maxMark: Number(e.maxMark),
          gradePoint: Number(e.gradePoints),
        })),
    }));
  },

  async createGradeScale(payload: {
    name: string;
    bands: GradeBand[];
    isActive?: boolean;
  }): Promise<GradeScaleVersion> {
    const created = await apiPost<BackendGradeScale>('/api/v1/grade-scales', {
      name: payload.name,
      versionNo: Math.floor(Date.now() / 1000) % 100000,
      validFrom: new Date().toISOString().slice(0, 10),
      entries: payload.bands.map((b) => ({
        gradeLetter: b.grade,
        minMark: b.minMark,
        maxMark: b.maxMark,
        gradePoints: b.gradePoint,
      })),
    });
    return {
      id: created.id,
      name: created.name,
      version: created.version ?? created.versionNo,
      isActive: created.isActive ?? !created.validTo,
      createdAt: created.createdAt,
      bands:
        created.bands ??
        (created.entries ?? []).map((e) => ({
          grade: e.gradeLetter,
          minMark: Number(e.minMark),
          maxMark: Number(e.maxMark),
          gradePoint: Number(e.gradePoints),
        })),
    };
  },

  async activateGradeScale(id: string): Promise<GradeScaleVersion> {
    return apiPatch<GradeScaleVersion>(`/api/v1/grade-scales/${encodeURIComponent(id)}`, {
      validTo: null,
    });
  },

  async listUsers(search?: string): Promise<SettingsUser[]> {
    const qs = buildQuery({ search, pageSize: 50 });
    const res = await apiGet<{ items?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(`/api/v1/users${qs}`);
    return unwrapItems(res).map((u) => {
      const userRoles = u.userRoles as Array<{ role?: { code?: Role } }> | undefined;
      return {
        id: String(u.id ?? ''),
        email: String(u.email ?? ''),
        fullName: String(u.fullName ?? ''),
        status: (u.status as SettingsUser['status']) ?? 'active',
        mfaEnabled: Boolean(u.mfaEnabled),
        lastLoginAt: u.lastLoginAt ? String(u.lastLoginAt) : undefined,
        roles:
          (u.roles as Role[] | undefined) ??
          (userRoles ?? [])
            .map((ur) => ur.role?.code)
            .filter((r): r is Role => Boolean(r)),
      };
    });
  },

  async updateUserStatus(
    userId: string,
    status: 'active' | 'disabled' | 'locked',
  ): Promise<SettingsUser> {
    return apiPatch<SettingsUser>(`/api/v1/users/${encodeURIComponent(userId)}`, { status });
  },

  async assignUserRole(userId: string, role: Role): Promise<SettingsUser> {
    return apiPut<SettingsUser>(`/api/v1/users/${encodeURIComponent(userId)}/roles`, {
      roles: [{ roleCode: role, scopeType: 'university', scopeId: null }],
    });
  },

  async listRoles(): Promise<RoleDefinition[]> {
    const res = await apiGet<{ items?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>('/api/v1/roles');
    return unwrapItems(res).map((r) => {
      const rolePerms = r.rolePermissions as Array<{ permission?: { code?: Permission } }> | undefined;
      return {
        role: (r.role ?? r.code) as Role,
        label: String(r.label ?? r.name ?? r.code ?? ''),
        description: r.description ? String(r.description) : '',
        mfaRequired: Boolean(
          r.mfaRequired ?? (r.code === 'SUPER_ADMIN' || r.code === 'HEAD_OF_EXAMINATIONS'),
        ),
        permissions:
          (r.permissions as Permission[] | undefined) ??
          (rolePerms ?? [])
            .map((rp) => rp.permission?.code)
            .filter((p): p is Permission => Boolean(p)),
      };
    });
  },

  async updateRolePermissions(role: Role, permissions: Permission[]): Promise<RoleDefinition> {
    return apiPut<RoleDefinition>(`/api/v1/roles/${encodeURIComponent(role)}`, { permissions });
  },

  async listSessions(): Promise<ActiveSession[]> {
    const res = await apiGet<{ items?: ActiveSession[]; data?: ActiveSession[] } | ActiveSession[]>(
      '/api/v1/auth/sessions',
    );
    return unwrapItems(res);
  },

  async revokeSession(sessionId: string): Promise<void> {
    await apiDelete(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`);
  },

  async listLoginHistory(): Promise<LoginHistoryEntry[]> {
    const res = await apiGet<{ items?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(
      '/api/v1/auth/login-history',
    );
    return unwrapItems(res).map((item) => {
      const actor = item.actor as { email?: string; fullName?: string } | undefined;
      const after = item.after as { email?: string } | undefined;
      const action = String(item.action ?? '');
      return {
        id: String(item.id ?? ''),
        email: String(item.email ?? actor?.email ?? after?.email ?? 'Unknown'),
        status:
          action.includes('LOCK')
            ? 'locked'
            : action.includes('FAIL')
              ? 'failed'
              : 'success',
        ipAddress: item.ipAddress ? String(item.ipAddress) : '—',
        userAgent: item.userAgent ? String(item.userAgent) : '—',
        timestamp: String(item.timestamp ?? item.createdAt ?? new Date().toISOString()),
      };
    });
  },

  async listDeliveryLogs(): Promise<NotificationDeliveryLog[]> {
    const res = await apiGet<{ items?: NotificationDeliveryLog[]; data?: NotificationDeliveryLog[] } | NotificationDeliveryLog[]>(
      '/api/v1/notifications/delivery-logs',
    );
    return unwrapItems(res);
  },

  async listAuditLogs(search?: string): Promise<AuditLogEntry[]> {
    const qs = buildQuery({ search, pageSize: 25 });
    const res = await apiGet<{ items?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(
      `/api/v1/audit-logs${qs}`,
    );
    return unwrapItems(res).map((item) => {
      const actor = item.actor as { email?: string; fullName?: string } | undefined;
      return {
        id: String(item.id ?? ''),
        action: String(item.action ?? ''),
        entityType: String(item.entityType ?? ''),
        entityId: item.entityId ? String(item.entityId) : undefined,
        actorEmail: item.actorEmail ? String(item.actorEmail) : actor?.email,
        actorName: item.actorName ? String(item.actorName) : actor?.fullName,
        ipAddress: item.ipAddress ? String(item.ipAddress) : undefined,
        createdAt: String(item.createdAt ?? new Date().toISOString()),
      };
    });
  },
};
