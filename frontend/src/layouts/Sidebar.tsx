import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as Tooltip from '@radix-ui/react-tooltip';
import {
  Archive,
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

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const PAPER_PERMISSIONS: readonly Permission[] = [
  PERMISSIONS.PAPER_SUBMIT,
  PERMISSIONS.PAPER_REVIEW,
  PERMISSIONS.PAPER_APPROVE,
  PERMISSIONS.PAPER_PRINT_AUTHORIZE,
];

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    id: 'academic-people',
    label: 'Academic & People',
    items: [
      {
        label: 'University Structure',
        href: '/university',
        icon: Building2,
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
        label: 'Courses & Offerings',
        href: '/courses',
        icon: BookOpen,
      },
    ],
  },
  {
    id: 'examinations',
    label: 'Examinations',
    items: [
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
        label: 'Exam Schedule',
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
        label: 'Question Papers',
        href: '/papers',
        icon: FileText,
        permissions: PAPER_PERMISSIONS,
      },
      {
        label: 'Past Papers',
        href: '/papers?tab=past-papers',
        icon: Archive,
        permissions: PAPER_PERMISSIONS,
      },
      {
        label: 'Exam Conduct',
        href: '/conduct',
        icon: Users,
        permissions: [
          PERMISSIONS.CONDUCT_RECORD,
          PERMISSIONS.HALL_ALLOCATE,
          PERMISSIONS.SCHEDULE_APPROVE,
        ],
      },
    ],
  },
  {
    id: 'grading-results',
    label: 'Grading & Results',
    items: [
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
        label: 'Grade Verification',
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
    ],
  },
  {
    id: 'insights-admin',
    label: 'Insights & Administration',
    items: [
      {
        label: 'Notifications',
        href: '/notifications',
        icon: Bell,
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
        label: 'Users & Roles',
        href: '/users',
        icon: ShieldCheck,
        permissions: [
          PERMISSIONS.AUTH_MANAGE_USERS,
          PERMISSIONS.USERS_READ,
          PERMISSIONS.USERS_MANAGE_ROLES,
        ],
      },
      {
        label: 'Audit Log',
        href: '/audit',
        icon: ClipboardList,
        permissions: [PERMISSIONS.AUDIT_VIEW, PERMISSIONS.AUDIT_READ],
      },
      {
        label: 'Settings',
        href: '/settings',
        icon: Settings,
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

function isNavItemActive(href: string, pathname: string, search: string): boolean {
  const [targetPath, targetQuery] = href.split('?');
  if (targetQuery) {
    return pathname === targetPath && new URLSearchParams(search).get('tab') === new URLSearchParams(targetQuery).get('tab');
  }
  if (targetPath === '/papers') {
    const tab = new URLSearchParams(search).get('tab');
    return pathname === '/papers' && tab !== 'past-papers';
  }
  return pathname === targetPath || (targetPath !== '/dashboard' && pathname.startsWith(`${targetPath}/`));
}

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
  const { pathname, search } = useLocation();
  const { hasAnyPermission } = useAuth();

  const visibleGroups = React.useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (!item.permissions || item.permissions.length === 0) return true;
          return hasAnyPermission(item.permissions);
        }),
      })).filter((group) => group.items.length > 0),
    [hasAnyPermission],
  );

  const renderLink = (item: NavItem, isCollapsed: boolean, onNavigate?: () => void) => {
    const isActive = isNavItemActive(item.href, pathname, search);
    const Icon = item.icon;

    const linkElement = (
      <Link
        to={item.href}
        onClick={onNavigate}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group relative flex min-h-[40px] md:min-h-[36px] items-center gap-3 rounded-control px-3 py-1.5 text-[13.5px] transition-colors duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
          isActive
            ? 'bg-[var(--faculty-light)] font-semibold text-[var(--faculty-primary)] dark:bg-[color-mix(in_srgb,var(--faculty-primary)_18%,transparent)] dark:text-[var(--faculty-secondary)]'
            : 'font-medium text-ink-secondary hover:bg-surface hover:text-ink-primary',
          isCollapsed && 'justify-center px-0',
        )}
      >
        {isActive && !isCollapsed && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--faculty-primary)] dark:bg-[var(--faculty-secondary)]"
          />
        )}
        <Icon
          className={cn(
            'h-[17px] w-[17px] shrink-0 transition-colors duration-150',
            isActive
              ? 'text-[var(--faculty-primary)] dark:text-[var(--faculty-secondary)]'
              : 'text-ink-secondary group-hover:text-ink-primary',
          )}
        />
        {!isCollapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );

    if (isCollapsed) {
      return (
        <Tooltip.Root delayDuration={150}>
          <Tooltip.Trigger asChild>{linkElement}</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              side="right"
              sideOffset={10}
              className="z-50 rounded-control border border-border bg-slate-900 px-2.5 py-1.5 text-[12px] font-medium text-white shadow-elevated dark:bg-slate-800"
            >
              {item.label}
              <Tooltip.Arrow className="fill-slate-900 dark:fill-slate-800" />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      );
    }

    return linkElement;
  };

  const renderGroups = (isCollapsed: boolean, onNavigate?: () => void) => (
    <div className={cn('space-y-4 py-3', isCollapsed ? 'px-2' : 'px-3')}>
      {visibleGroups.map((group, groupIndex) => (
        <div key={group.id}>
          {!isCollapsed ? (
            <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.02em] text-ink-muted">
              {group.label}
            </div>
          ) : (
            groupIndex > 0 && <div className="mx-2 mb-2 border-t border-border" aria-hidden="true" />
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.href}>{renderLink(item, isCollapsed, onNavigate)}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <Tooltip.Provider>
      {/* Desktop / Tablet Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 border-r border-border bg-card transition-[width] duration-200',
          collapsed ? 'w-[72px]' : 'w-[256px]',
        )}
      >
        <div className="flex h-12 items-center justify-between border-b border-border px-3">
          {!collapsed && (
            <span className="px-1 text-[12px] font-semibold text-ink-secondary">
              Navigation
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-control text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary',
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
          {renderGroups(collapsed)}
        </nav>
      </aside>

      {/* Mobile / Tablet Overlay Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile navigation"
            className="fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col border-r border-border bg-card shadow-popover"
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/nsbm-logo.png"
                  alt="NSBM Green University Town"
                  className="h-7 w-auto shrink-0 object-contain dark:rounded dark:bg-white dark:px-1 dark:py-0.5"
                />
                <div className="leading-tight">
                  <span className="block text-[13px] font-semibold text-ink-primary">
                    Exam ERP
                  </span>
                  <span className="block text-[10.5px] text-ink-secondary">
                    Exams Division
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-control text-ink-secondary hover:bg-surface hover:text-ink-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Main mobile" className="flex-1 overflow-y-auto">
              {renderGroups(false, onCloseMobile)}
            </nav>
          </aside>
        </div>
      )}
    </Tooltip.Provider>
  );
}

/** Mobile bottom navigation for the 4 most-used screens (360-767px). */
export function MobileBottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const { pathname, search } = useLocation();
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
        const active = isNavItemActive(item.href, pathname, search);
        return (
          <Link
            key={item.href}
            to={item.href}
            className={cn(
              'flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-control px-2 text-[11px] font-medium',
              active
                ? 'font-semibold text-[var(--faculty-primary)] dark:text-[var(--faculty-secondary)]'
                : 'text-ink-secondary',
            )}
          >
            <Icon
              className={cn(
                'h-5 w-5',
                active && 'text-[var(--faculty-primary)] dark:text-[var(--faculty-secondary)]',
              )}
            />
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
