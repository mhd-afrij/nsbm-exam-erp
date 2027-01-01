import * as React from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import type { Permission, Role } from '@nsbm/shared';
import { useAuth } from '@/lib/auth-context';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export interface RoleGuardProps {
  permissions?: readonly (Permission | string)[];
  roles?: readonly Role[];
  children?: React.ReactNode;
}

export function RoleGuard({ permissions, roles, children }: RoleGuardProps) {
  const { user, isLoading, hasAnyPermission, hasRole } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
          <p className="text-[13px] text-ink-secondary">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const hasRequiredRole =
    !roles || roles.length === 0 || roles.some((role) => hasRole(role));
  const hasRequiredPermission =
    !permissions || permissions.length === 0 || hasAnyPermission(permissions);

  if (!hasRequiredRole || !hasRequiredPermission) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <Card className="max-w-md p-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-status-rejected-bg text-status-rejected">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-[18px] font-semibold text-ink-primary">Access restricted</h1>
          <p className="mt-1.5 text-[13px] text-ink-secondary">
            Your account does not have permission to view this section. Contact the Examinations
            Division if you need access.
          </p>
          <div className="mt-5 flex justify-center">
            <Link to="/dashboard">
              <Button variant="outline">Return to dashboard</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children ?? <Outlet />}</>;
}
