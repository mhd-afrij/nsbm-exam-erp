import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building,
  Building2,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileText,
  Gavel,
  GraduationCap,
  LayoutDashboard,
  LineChart,
  MoreHorizontal,
  ScrollText,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { PERMISSIONS, type Permission } from '@nsbm/shared';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permissions?: readonly Permission[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'University structure',
    href: '/university',
    icon: Building2,
  },
  {
    label: 'Users & roles',
    href: '/users',
    icon: ShieldCheck,
    permissions: [
      PERMISSIONS.AUTH_MANAGE_USERS,
      PERMISSIONS.USERS_READ,
      PERMISSIONS.USERS_MANAGE_ROLES,
    ],
  },
  {
    label: 'Students',
    href: '/students',
    icon: GraduationCap,
    permissions: [PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENTS_READ],
  },
  {
    label: 'Lecturers',
    href: '/lecturers',
    icon: UserCheck,
    permissions: [PERMISSIONS.STUDENT_READ, PERMISSIONS.LECTURERS_READ],
  },
  {
    label: 'Courses & offerings',
    href: '/courses',
    icon: BookOpen,
  },
  {
    label: 'Halls',
    href: '/halls',
    icon: Building,
    permissions: [
      PERMISSIONS.HALL_ALLOCATE,
      PERMISSIONS.SCHEDULE_CREATE,
      PERMISSIONS.SCHEDULE_APPROVE,
    ],
  },
  {
    label: 'Exam schedule',
    href: '/schedule',
    icon: CalendarClock,
    permissions: [
      PERMISSIONS.SCHEDULE_CREATE,
      PERMISSIONS.SCHEDULE_APPROVE,
      PERMISSIONS.HALL_ALLOCATE,
    ],
  },
  {
    label: 'Registration',
    href: '/registration',
    icon: ClipboardCheck,
    permissions: [
      PERMISSIONS.REGISTRATION_CREATE,
      PERMISSIONS.REGISTRATION_APPROVE,
      PERMISSIONS.HALL_ALLOCATE,
    ],
  },
  {
    label: 'Question papers',
    href: '/papers',
    icon: FileText,
    permissions: [
      PERMISSIONS.PAPER_SUBMIT,
      PERMISSIONS.PAPER_REVIEW,
      PERMISSIONS.PAPER_APPROVE,
      PERMISSIONS.PAPER_PRINT_AUTHORIZE,
    ],
  },
  {
    label: 'Exam conduct',
    href: '/conduct',
    icon: Users,
    permissions: [
      PERMISSIONS.CONDUCT_RECORD,
      PERMISSIONS.HALL_ALLOCATE,
      PERMISSIONS.SCHEDULE_APPROVE,
    ],
  },
  {
    label: 'Grading',
    href: '/grading',
    icon: Award,
    permissions: [
      PERMISSIONS.MARKS_ENTER,
      PERMISSIONS.GRADE_VERIFY,
      PERMISSIONS.GRADE_APPROVE,
    ],
  },
  {
    label: 'Grade verification',
    href: '/verification',
    icon: CheckSquare,
    permissions: [
      PERMISSIONS.GRADE_VERIFY,
      PERMISSIONS.GRADE_APPROVE,
      PERMISSIONS.GRADE_CORRECT,
    ],
  },
  {
    label: 'Results',
    href: '/results',
    icon: FileCheck2,
  },
  {
    label: 'Appeals',
    href: '/appeals',
    icon: Gavel,
  },
  {
    label: 'Transcripts',
    href: '/transcripts',
    icon: ScrollText,
  },
  {
    label: 'Reports',
    href: '/reports',
    icon: BarChart3,
    permissions: [PERMISSIONS.REPORT_VIEW],
  },
  {
    label: 'Analytics',
    href: '/analytics',
    icon: LineChart,
    permissions: [PERMISSIONS.REPORT_VIEW],
  },
  {
    label: 'Notifications',
    href: '/notifications',
    icon: Bell,
  },
  {
    label: 'Audit log',
    href: '/audit',
    icon: ClipboardList,
    permissions: [PERMISSIONS.AUDIT_VIEW, PERMISSIONS.AUDIT_READ],
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: Settings,
  },
];

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { pathname } = useLocation();
  const { hasAnyPermission } = useAuth();

  const visibleItems = React.useMemo(
    () =>
      NAV_ITEMS.filter((item) => {
        if (!item.permissions || item.permissions.length === 0) return true;
        return hasAnyPermission(item.permissions);
      }),
    [hasAnyPermission],
  );

  const renderLinks = (isCollapsed: boolean, onNavigate?: () => void) => (
    <ul className="space-y-1 px-2 py-3">
      {visibleItems.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              to={item.href}
              onClick={onNavigate}
              title={isCollapsed ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex min-h-[44px] md:min-h-[38px] items-center gap-3 rounded-control px-3 py-2 text-[14px] font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                isActive
                  ? 'bg-brand-primary-light text-brand-primary font-semibold'
                  : 'text-ink-secondary hover:bg-surface hover:text-ink-primary',
                isCollapsed && 'justify-center px-2',
              )}
            >
              <Icon
                className={cn(
                  'h-[18px] w-[18px] shrink-0',
                  isActive ? 'text-brand-primary' : 'text-ink-secondary',
                )}
              />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Desktop / Tablet Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 border-r border-border bg-card transition-[width] duration-200',
          collapsed ? 'w-[72px]' : 'w-[256px]',
        )}
      >
        <div className="flex h-11 items-center justify-between border-b border-border bg-gradient-to-r from-brand-primary/5 to-brand-accent/10 px-3">
          {!collapsed && (
            <span className="text-[12px] font-semibold text-ink-secondary">
              Navigation
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-control text-ink-secondary hover:bg-surface hover:text-ink-primary',
              collapsed && 'mx-auto',
            )}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto">
          {renderLinks(collapsed)}
        </nav>
      </aside>

      {/* Mobile / Tablet Overlay Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile navigation"
            className="fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col border-r border-border bg-card shadow-lg"
          >
            <div className="flex h-16 items-center justify-between border-b border-border bg-gradient-to-r from-brand-primary to-brand-accent px-4">
              <span className="text-[14px] font-semibold text-white">
                NSBM Exam ERP
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-control bg-white/90 text-ink-primary hover:bg-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Main mobile" className="flex-1 overflow-y-auto">
              {renderLinks(false, onCloseMobile)}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}

/** Mobile bottom navigation for the 4 most-used screens (360-767px). */
export function MobileBottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const { pathname } = useLocation();
  const { hasAnyPermission } = useAuth();

  const primaryItems = React.useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => !item.permissions || hasAnyPermission(item.permissions),
      ).slice(0, 4),
    [hasAnyPermission],
  );

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-border bg-card px-2 md:hidden"
    >
      {primaryItems.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            to={item.href}
            className={cn(
              'flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-control px-2 text-[11px] font-medium',
              active ? 'text-brand-primary font-semibold' : 'text-ink-secondary',
            )}
          >
            <Icon className="h-5 w-5" />
            <span className="max-w-[68px] truncate">{item.label.split(' ')[0]}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onOpenMore}
        className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-control px-2 text-[11px] font-medium text-ink-secondary"
      >
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
        <span>More</span>
      </button>
    </nav>
  );
}
