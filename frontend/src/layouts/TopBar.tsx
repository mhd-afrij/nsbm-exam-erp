import * as React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { apiGet, apiPatch } from '@/lib/api-client';
import { formatDateTime } from '@/lib/utils';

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
  audit: 'Audit log',
  settings: 'Settings',
};

export interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = React.useState(false);

  const segments = pathname.split('/').filter(Boolean);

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

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-[#1B5FA8] via-[#1B5FA8] to-[#7CC242] px-4 text-white lg:px-6">
      {/* Left: Mobile menu button + Brand + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-control text-white hover:bg-white/15 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <Link
          to="/dashboard"
          className="flex items-center gap-2.5 rounded-control px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-white font-bold text-brand-primary shadow-sm">
            N
          </div>
          <div className="hidden sm:block leading-tight">
            <span className="block text-[14px] font-semibold tracking-tight text-white">
              NSBM Exam &amp; Grading ERP
            </span>
            <span className="block text-[11px] text-white/80">
              Green University Town
            </span>
          </div>
        </Link>

        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="hidden xl:flex items-center gap-1.5 pl-4 text-[13px] text-white/85">
          <Link to="/dashboard" className="hover:text-white">
            Home
          </Link>
          {segments.map((seg, index) => {
            const href = `/${segments.slice(0, index + 1).join('/')}`;
            const label = ROUTE_LABELS[seg] ?? seg;
            const isLast = index === segments.length - 1;
            return (
              <React.Fragment key={href}>
                <ChevronRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                {isLast ? (
                  <span className="font-medium text-white">{label}</span>
                ) : (
                  <Link to={href} className="hover:text-white">
                    {label}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Right: Global search + Notifications + Profile */}
      <div className="flex items-center gap-2.5">
        <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
          <label htmlFor="global-search" className="sr-only">
            Search students or courses
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
            aria-hidden="true"
          />
          <input
            id="global-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search students..."
            className="h-9 w-56 rounded-control border border-white/20 bg-white/95 pl-9 pr-3 text-[13px] text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          />
        </form>

        {/* Notifications */}
        <DropdownMenu.Root open={notifOpen} onOpenChange={setNotifOpen}>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              className="relative flex h-9 w-9 min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] items-center justify-center rounded-control bg-white/95 text-ink-primary hover:bg-white"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-status-rejected px-1 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 w-80 rounded-card border border-border bg-card p-2 text-ink-primary shadow-lg"
            >
              <div className="border-b border-border px-2 py-1.5">
                <p className="text-[13px] font-semibold">Notifications</p>
              </div>
              {notifications.length === 0 ? (
                <p className="px-3 py-6 text-center text-[13px] text-ink-secondary">
                  No new notifications.
                </p>
              ) : (
                <div className="max-h-72 divide-y divide-border overflow-y-auto">
                  {notifications.slice(0, 6).map((item) => (
                    <DropdownMenu.Item
                      key={item.id}
                      onSelect={() => void handleMarkRead(item.id)}
                      className="flex cursor-pointer flex-col gap-0.5 rounded-[6px] px-2.5 py-2 outline-none hover:bg-surface"
                    >
                      <span className="text-[13px] font-medium text-ink-primary">
                        {item.title}
                      </span>
                      {item.body && (
                        <span className="text-[12px] text-ink-secondary">{item.body}</span>
                      )}
                      <span className="text-[11px] text-ink-muted">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </DropdownMenu.Item>
                  ))}
                </div>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Profile Menu */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex h-9 min-h-[44px] md:min-h-[36px] items-center gap-2 rounded-control bg-white/95 px-2.5 text-left text-ink-primary hover:bg-white"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-primary-light text-brand-primary">
                <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div className="hidden sm:block leading-tight">
                <span className="block max-w-[140px] truncate text-[13px] font-medium text-ink-primary">
                  {user?.fullName ?? 'Account'}
                </span>
                <span className="block max-w-[140px] truncate text-[11px] text-ink-secondary">
                  {primaryRole}
                </span>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 w-60 rounded-card border border-border bg-card p-1.5 text-ink-primary shadow-lg"
            >
              <div className="border-b border-border px-3 py-2">
                <p className="truncate text-[13px] font-semibold text-ink-primary">
                  {user?.fullName}
                </p>
                <p className="truncate text-[12px] text-ink-secondary">{user?.email}</p>
              </div>
              <DropdownMenu.Item asChild>
                <Link
                  to="/settings"
                  className="mt-1 flex cursor-pointer items-center gap-2 rounded-[6px] px-3 py-2 text-[13px] text-ink-primary outline-none hover:bg-surface"
                >
                  Settings
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => void handleLogout()}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-3 py-2 text-[13px] text-status-rejected outline-none hover:bg-status-rejected-bg"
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
