import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Permission, Role, ScopeType } from '@nsbm/shared';
import { ApiError, apiGet, apiPost } from './api-client';

export interface AuthRoleAssignment {
  id?: string;
  role: Role;
  scopeType: ScopeType;
  scopeId?: string | null;
  scopeName?: string | null;
}

export interface AuthorizedFaculty {
  id: string;
  code: string;
  name: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  status: 'active' | 'locked' | 'disabled';
  mfaEnabled?: boolean;
  roles: AuthRoleAssignment[];
  permissions: Permission[];
  allFacultiesAccess: boolean;
  authorizedFaculties: AuthorizedFaculty[];
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
  hasPermission: (permission: Permission | string) => boolean;
  hasAnyPermission: (permissions: readonly (Permission | string)[]) => boolean;
  hasRole: (role: Role) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface RawAuthScope {
  roleCode: Role;
  scopeType: ScopeType;
  scopeId?: string | null;
}

interface RawAuthUser extends Omit<AuthUser, 'roles' | 'allFacultiesAccess' | 'authorizedFaculties'> {
  roles: Array<AuthRoleAssignment | Role>;
  scopes?: RawAuthScope[];
  allFacultiesAccess?: boolean;
  authorizedFaculties?: AuthorizedFaculty[];
}

const ALL_FACULTIES_ROLES = new Set<Role>([
  'SUPER_ADMIN',
  'ADMIN',
  'HEAD_OF_EXAMINATIONS',
  'EXAMINATION_OFFICER',
  'FINANCE_OFFICER',
  'ACADEMIC_OFFICER',
]);

function normalizeAuthUser(raw: RawAuthUser): AuthUser {
  let roles: AuthRoleAssignment[];
  if (Array.isArray(raw.scopes) && raw.scopes.length > 0) {
    roles = raw.scopes.map((s) => ({
      role: s.roleCode,
      scopeType: s.scopeType,
      scopeId: s.scopeId ?? null,
    }));
  } else if (Array.isArray(raw.roles)) {
    roles = raw.roles.map((r) =>
      typeof r === 'string'
        ? { role: r, scopeType: 'university' as ScopeType, scopeId: null }
        : r,
    );
  } else {
    roles = [];
  }

  const allFacultiesAccess =
    typeof raw.allFacultiesAccess === 'boolean'
      ? raw.allFacultiesAccess
      : roles.some(
          (r) => r.scopeType === 'university' || ALL_FACULTIES_ROLES.has(r.role),
        );

  const authorizedFaculties: AuthorizedFaculty[] = Array.isArray(raw.authorizedFaculties)
    ? raw.authorizedFaculties
    : [];

  return {
    id: raw.id,
    email: raw.email,
    fullName: raw.fullName,
    status: raw.status,
    mfaEnabled: raw.mfaEnabled,
    roles,
    permissions: raw.permissions ?? [],
    allFacultiesAccess,
    authorizedFaculties,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const raw = await apiGet<RawAuthUser>('/api/v1/auth/me');
      const me = normalizeAuthUser(raw);
      setUser(me);
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        return null;
      }
      const message =
        err instanceof Error ? err.message : 'Unable to verify your session.';
      setError(message);
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await apiPost('/api/v1/auth/logout');
    } catch {
      // Clear client state even if session already expired
    } finally {
      setUser(null);
    }
  }, []);

  const permissionSet = useMemo(() => {
    return new Set<string>(user?.permissions ?? []);
  }, [user]);

  const isSuperAdmin = useMemo(() => {
    return user?.roles?.some((r) => r.role === 'SUPER_ADMIN') ?? false;
  }, [user]);

  const hasPermission = useCallback(
    (permission: Permission | string) => {
      if (!user) return false;
      if (isSuperAdmin) return true;
      return permissionSet.has(permission);
    },
    [user, isSuperAdmin, permissionSet],
  );

  const hasAnyPermission = useCallback(
    (permissions: readonly (Permission | string)[]) => {
      if (!user) return false;
      if (isSuperAdmin) return true;
      return permissions.some((p) => permissionSet.has(p));
    },
    [user, isSuperAdmin, permissionSet],
  );

  const hasRole = useCallback(
    (role: Role) => {
      return user?.roles?.some((r) => r.role === role) ?? false;
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      error,
      refreshUser,
      logout,
      hasPermission,
      hasAnyPermission,
      hasRole,
    }),
    [user, isLoading, error, refreshUser, logout, hasPermission, hasAnyPermission, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
