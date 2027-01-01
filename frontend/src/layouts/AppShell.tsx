import * as React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth-context';
import { MobileBottomNav, Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = React.useState<boolean>(false);
  const [mobileOpen, setMobileOpen] = React.useState<boolean>(false);

  const storageKey = user ? `nsbm_sidebar_collapsed_${user.id}` : 'nsbm_sidebar_collapsed';

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved !== null) {
        setCollapsed(saved === 'true');
      } else if (window.innerWidth >= 1024 && window.innerWidth < 1280) {
        // 1024 to 1279 px: sidebar collapsed by default
        setCollapsed(true);
      }
    } catch {
      // Ignore storage access issues
    }
  }, [storageKey]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(storageKey, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-card focus:px-4 focus:py-2 focus:text-brand-primary focus:shadow-elevated"
      >
        Skip to main content
      </a>

      <TopBar onOpenMobileMenu={() => setMobileOpen(true)} />

      <div className="flex flex-1">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <main
            id="main-content"
            className="mx-auto w-full max-w-content flex-1 px-4 py-6 pb-20 sm:px-6 md:pb-6 lg:px-8"
          >
            {children}
          </main>

          <footer className="hidden border-t border-border bg-card px-6 py-4 text-[12px] text-ink-secondary md:block">
            <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-4">
              <p>
                NSBM Green University, Pitipana, Homagama, Colombo &middot; Examinations Division
              </p>
              <nav aria-label="Quick links" className="flex flex-wrap items-center gap-4">
                <Link to="/dashboard" className="transition-colors hover:text-brand-primary">
                  Dashboard
                </Link>
                <Link to="/university" className="transition-colors hover:text-brand-primary">
                  University structure
                </Link>
                <Link to="/courses" className="transition-colors hover:text-brand-primary">
                  Courses &amp; offerings
                </Link>
                <Link to="/settings" className="transition-colors hover:text-brand-primary">
                  Settings
                </Link>
              </nav>
            </div>
          </footer>
        </div>
      </div>

      <MobileBottomNav onOpenMore={() => setMobileOpen(true)} />
    </div>
  );
}
