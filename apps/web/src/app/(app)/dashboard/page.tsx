'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  ClipboardList,
  GraduationCap,
  Settings,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PERMISSIONS } from '@nsbm/shared';
import { apiGet, type PaginatedResponse } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatCount } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, MetricCard } from '@/components/ui/Card';
import { Badge, StatusBadge } from '@/components/ui/Badge';

interface DashboardMetrics {
  students: number | null;
  courses: number | null;
  faculties: number | null;
  users: number | null;
}

export default function DashboardPage() {
  const { user, hasAnyPermission } = useAuth();
  const [metrics, setMetrics] = React.useState<DashboardMetrics>({
    students: null,
    courses: null,
    faculties: null,
    users: null,
  });
  const [isLoading, setIsLoading] = React.useState(true);

  const canReadStudents = hasAnyPermission([PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENTS_READ]);
  const canManageUsers = hasAnyPermission([
    PERMISSIONS.AUTH_MANAGE_USERS,
    PERMISSIONS.USERS_READ,
  ]);
  const canReadAudit = hasAnyPermission([PERMISSIONS.AUDIT_VIEW, PERMISSIONS.AUDIT_READ]);

  React.useEffect(() => {
    let active = true;

    async function loadSummary() {
      setIsLoading(true);
      const extractTotal = (res: PaginatedResponse<unknown> | unknown[]) =>
        Array.isArray(res) ? res.length : (res.total ?? res.items?.length ?? 0);

      const [studentsRes, coursesRes, facultiesRes, usersRes] = await Promise.allSettled([
        canReadStudents
          ? apiGet<PaginatedResponse<unknown> | unknown[]>('/api/v1/students?page=1&pageSize=1')
          : Promise.resolve(null),
        apiGet<PaginatedResponse<unknown> | unknown[]>('/api/v1/courses?page=1&pageSize=1'),
        apiGet<PaginatedResponse<unknown> | unknown[]>('/api/v1/faculties?page=1&pageSize=1'),
        canManageUsers
          ? apiGet<PaginatedResponse<unknown> | unknown[]>('/api/v1/users?page=1&pageSize=1')
          : Promise.resolve(null),
      ]);

      if (!active) return;
      setMetrics({
        students:
          studentsRes.status === 'fulfilled' && studentsRes.value !== null
            ? extractTotal(studentsRes.value)
            : null,
        courses: coursesRes.status === 'fulfilled' ? extractTotal(coursesRes.value) : null,
        faculties: facultiesRes.status === 'fulfilled' ? extractTotal(facultiesRes.value) : null,
        users:
          usersRes.status === 'fulfilled' && usersRes.value !== null
            ? extractTotal(usersRes.value)
            : null,
      });
      setIsLoading(false);
    }

    void loadSummary();
    return () => {
      active = false;
    };
  }, [canReadStudents, canManageUsers]);

  const quickActions = React.useMemo(() => {
    const items = [
      {
        title: 'University structure',
        description: 'Manage faculties, departments, programmes, academic years, and semesters.',
        href: '/university',
        icon: Building2,
        visible: true,
      },
      {
        title: 'Students',
        description: 'Search student records, enrolments, and programme statuses.',
        href: '/students',
        icon: GraduationCap,
        visible: canReadStudents,
      },
      {
        title: 'Lecturers',
        description: 'View academic staff records and department assignments.',
        href: '/lecturers',
        icon: UserCheck,
        visible: canReadStudents,
      },
      {
        title: 'Courses & offerings',
        description: 'Browse course catalogue, semester offerings, and student enrolments.',
        href: '/courses',
        icon: BookOpen,
        visible: true,
      },
      {
        title: 'Users & roles',
        description: 'Manage staff accounts, role assignments, and organisational scopes.',
        href: '/users',
        icon: ShieldCheck,
        visible: canManageUsers,
      },
      {
        title: 'Audit log',
        description: 'Inspect authentication events, role changes, and denied access records.',
        href: '/audit',
        icon: ClipboardList,
        visible: canReadAudit,
      },
      {
        title: 'System settings',
        description: 'Review university configuration and active grade scale versions.',
        href: '/settings',
        icon: Settings,
        visible: true,
      },
    ];
    return items.filter((item) => item.visible);
  }, [canReadStudents, canManageUsers, canReadAudit]);

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.fullName ?? 'Staff'}`}
        description="Overview of your academic administration workspace and permitted modules."
      />

      {/* Summary Metrics */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Faculties"
          value={isLoading ? '...' : metrics.faculties !== null ? formatCount(metrics.faculties) : '—'}
          detail="Active academic faculties"
          icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Courses"
          value={isLoading ? '...' : metrics.courses !== null ? formatCount(metrics.courses) : '—'}
          detail="Registered course modules"
          icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
        />
        {canReadStudents && (
          <MetricCard
            label="Students"
            value={isLoading ? '...' : metrics.students !== null ? formatCount(metrics.students) : '—'}
            detail="Records within your scope"
            icon={<GraduationCap className="h-4 w-4" aria-hidden="true" />}
          />
        )}
        {canManageUsers && (
          <MetricCard
            label="System users"
            value={isLoading ? '...' : metrics.users !== null ? formatCount(metrics.users) : '—'}
            detail="Accounts with assigned roles"
            icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
          />
        )}
      </div>

      {/* Role & Scope Card + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Available modules</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-start gap-3 rounded-control border border-border bg-card p-3.5 transition-colors hover:border-brand-primary/40 hover:bg-surface/60"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-primary-light text-brand-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-ink-primary group-hover:text-brand-primary">
                        {action.title}
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-brand-primary" aria-hidden="true" />
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-secondary">
                      {action.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your access profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <p className="text-[12px] text-ink-secondary">Account status</p>
              <StatusBadge status={user?.status ?? 'active'} />
            </div>

            <div className="space-y-2">
              <p className="text-[12px] text-ink-secondary">Assigned roles &amp; scopes</p>
              {user?.roles && user.roles.length > 0 ? (
                <ul className="space-y-2">
                  {user.roles.map((r, idx) => (
                    <li
                      key={`${r.role}-${r.scopeType}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-control border border-border bg-surface px-3 py-2 text-[13px]"
                    >
                      <span className="font-medium text-ink-primary">
                        {r.role.replace(/_/g, ' ')}
                      </span>
                      <Badge variant="submitted">{r.scopeType}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-ink-secondary">No roles assigned.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
