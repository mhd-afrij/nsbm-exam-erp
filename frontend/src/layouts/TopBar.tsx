import * as React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { FacultySelector } from '@/components/layout/FacultySelector';
import { useAuth } from '@/lib/auth-context';
import { useFacultyTheme } from '@/lib/faculty-theme-context';
import { apiGet, apiPatch } from '@/lib/api-client';
import { cn, formatDateTime } from '@/lib/utils';

interface NotificationItem {
  id: string;
  title: string;
  body?: string;
  readAt?: string | null;
  createdAt: string;
}

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  university: 'University structure',
  users: 'Users & roles',
  students: 'Students',
  lecturers: 'Lecturers',
  courses: 'Courses & offerings',
  halls: 'Halls',
  schedule: 'Exam schedule',
  registration: 'Registration',
  papers: 'Question papers',
  conduct: 'Exam conduct',
  grading: 'Grading',
  verification: 'Grade verification',
  results: 'Results',
  appeals: 'Appeals',
  transcripts: 'Transcripts',
  notifications: 'Notifications',
  reports: 'Reports',
  analytics: 'Analytics',
  audit: 'Audit log',
  settings: 'Settings',
};

function getDisplayName(fullName?: string | null, email?: string | null): string {
  if (fullName && fullName.trim()) return fullName.trim();
  if (email && email.includes('@')) {
    const local = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    if (local) return local.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return 'Account';
}

function getInitials(name?: string | null, email?: string | null): string {
  const display = getDisplayName(name, email);
  if (display === 'Account') return 'NS';
  const parts = display.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useFacultyTheme();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = React.useState(false);

  const segments = pathname.split('/').filter(Boolean);
  const activeTab = new URLSearchParams(search).get('tab');

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    apiGet<{ items?: NotificationItem[] } | NotificationItem[]>('/api/v1/notifications')
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res.items ?? []);
        setNotifications(list);
      })
      .catch(() => {
        // Notifications endpoint may not have records yet
      });
    return () => {
      active = false;
    };
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const handleMarkRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
    );
    try {
      await apiPatch(`/api/v1/notifications/${id}/read`);
    } catch {
      // Ignore if endpoint is unavailable
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/students?search=${encodeURIComponent(q)}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const primaryRole = user?.roles?.[0]?.role
    ? user.roles[0].role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Staff';

  const displayName = getDisplayName(user?.fullName, user?.email);
  const initials = getInitials(user?.fullName, user?.email);
  // Settings renders its own deep contextual breadcrumb (Dashboard > Settings > Group > Section)
  const showTopBarBreadcrumb = segments[0] !== 'settings';

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-4 border-b border-border bg-card pr-4 shadow-card lg:pr-6">
      {/* Left: Mobile menu button + Brand (aligned to sidebar width) + Breadcrumbs */}
      <div className="flex min-w-0 items-center">
        <div className="flex h-16 items-center gap-2 px-4 lg:w-[240px] lg:shrink-0 lg:border-r lg:border-border lg:px-5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-control text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link
            to="/dashboard"
            className="flex min-w-0 items-center gap-2.5 rounded-control py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <img
              src="/nsbm-logo.png"
              alt="NSBM Green University Town"
              className="h-8 w-auto shrink-0 object-contain dark:rounded dark:bg-white dark:px-1.5 dark:py-0.5"
            />
            <span className="hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
            <div className="hidden min-w-0 sm:block leading-tight">
              <span className="block truncate text-[13px] font-semibold tracking-tight text-ink-primary">
                Exam ERP
              </span>
              <span className="block truncate text-[10.5px] font-medium text-ink-secondary">
                Exams Division
              </span>
            </div>
          </Link>
        </div>

        {/* Breadcrumbs (hidden on routes with their own contextual breadcrumb) */}
        {showTopBarBreadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="hidden items-center gap-1.5 pl-6 text-[13px] text-ink-secondary xl:flex"
          >
            <Link to="/dashboard" className="transition-colors hover:text-brand-primary">
              Dashboard
            </Link>
            {segments.map((seg, index) => {
              if (seg === 'dashboard' && segments.length === 1) return null;
              const href = `/${segments.slice(0, index + 1).join('/')}`;
              const isPastPapers = seg === 'papers' && activeTab === 'past-papers';
              const label = isPastPapers ? 'Past papers' : (ROUTE_LABELS[seg] ?? seg);
              const isLast = index === segments.length - 1;
              return (
                <React.Fragment key={href}>
                  <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  {isLast ? (
                    <span className="font-semibold text-ink-primary">{label}</span>
                  ) : (
                    <Link to={href} className="transition-colors hover:text-brand-primary">
                      {label}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        )}
      </div>

      {/* Right: Global search + Faculty selector + utility icons + Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <form onSubmit={handleSearchSubmit} className="relative hidden lg:block">
          <label htmlFor="global-search" className="sr-only">
            Search students or courses
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="global-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search students, courses..."
            className="h-9 w-56 rounded-control border border-border bg-surface pl-9 pr-3 text-[13px] text-ink-primary placeholder:text-ink-muted transition-colors duration-150 focus:border-brand-blue focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/20"
          />
        </form>

        <FacultySelector />

        <button
          type="button"
          onClick={toggleMode}
          aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-9 w-9 min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] items-center justify-center rounded-control text-ink-secondary transition-colors duration-150 hover:bg-surface hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {mode === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {/* Notifications */}
        <DropdownMenu.Root open={notifOpen} onOpenChange={setNotifOpen}>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              className="relative flex h-9 w-9 min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] items-center justify-center rounded-control text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="tabular-nums absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-status-rejected-solid px-1 text-[10px] font-semibold text-white ring-2 ring-card">
                  {unreadCount}
                </span>
              )}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 w-80 rounded-card border border-border bg-card p-2 text-ink-primary shadow-popover"
            >
              <div className="flex items-center justify-between border-b border-border px-2.5 py-2">
                <p className="text-[13px] font-semibold text-ink-primary">Notifications</p>
                {unreadCount > 0 && (
                  <span className="tabular-nums rounded-full bg-brand-primary-light px-2 py-0.5 text-[11px] font-semibold text-brand-primary">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="px-3 py-6 text-center text-[13px] text-ink-secondary">
                  No new notifications.
                </p>
              ) : (
                <div className="max-h-72 divide-y divide-border overflow-y-auto py-1">
                  {notifications.slice(0, 6).map((item) => (
                    <DropdownMenu.Item
                      key={item.id}
                      onSelect={() => void handleMarkRead(item.id)}
                      className={cn(
                        'flex cursor-pointer flex-col gap-0.5 rounded-control px-2.5 py-2 outline-none transition-colors hover:bg-surface',
                        !item.readAt && 'bg-brand-primary-light/40',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-medium text-ink-primary">
                          {item.title}
                        </span>
                        {!item.readAt && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-blue" />
                        )}
                      </div>
                      {item.body && (
                        <span className="line-clamp-2 text-[12px] text-ink-secondary">
                          {item.body}
                        </span>
                      )}
                      <span className="text-[11px] text-ink-muted">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </DropdownMenu.Item>
                  ))}
                </div>
              )}
              <div className="border-t border-border pt-1.5">
                <DropdownMenu.Item asChild>
                  <Link
                    to="/notifications"
                    className="flex w-full cursor-pointer items-center justify-center rounded-control px-2.5 py-1.5 text-[12px] font-semibold text-brand-blue outline-none hover:bg-surface"
                  >
                    View all notifications
                  </Link>
                </DropdownMenu.Item>
              </div>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Subtle vertical divider before Profile */}
        <span className="mx-0.5 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />

        {/* Profile Menu */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex h-10 min-h-[44px] md:min-h-[40px] items-center gap-2.5 rounded-control px-2 text-left text-ink-primary transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-primary text-[11px] font-semibold text-white">
                {initials}
              </div>
              <div className="hidden min-w-0 sm:block leading-tight">
                <span className="block max-w-[140px] truncate text-[12.5px] font-semibold text-ink-primary">
                  {displayName}
                </span>
                <span className="block truncate text-[11px] text-ink-secondary">
                  {primaryRole}
                </span>
              </div>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 w-64 rounded-card border border-border bg-card p-1.5 text-ink-primary shadow-popover"
            >
              <div className="border-b border-border px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-semibold text-ink-primary">
                    {displayName}
                  </p>
                  <span className="shrink-0 rounded-full bg-brand-primary-light px-2 py-0.5 text-[10px] font-semibold text-[var(--faculty-dark,#0F2947)]">
                    {primaryRole}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[12px] text-ink-secondary">{user?.email}</p>
              </div>
              <DropdownMenu.Item asChild>
                <Link
                  to="/settings"
                  className="mt-1 flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-[13px] text-ink-primary outline-none transition-colors hover:bg-surface"
                >
                  <Settings className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                  <span>Settings</span>
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => void handleLogout()}
                className="flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-[13px] text-danger outline-none transition-colors hover:bg-status-rejected-bg"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign out</span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
