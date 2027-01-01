import * as React from 'react';
import {
  Award,
  Bell,
  Building2,
  ClipboardCheck,
  CreditCard,
  DatabaseBackup,
  FileCheck2,
  FileText,
  GitBranch,
  GraduationCap,
  HardDrive,
  Info,
  KeyRound,
  LayoutDashboard,
  Lock,
  Mail,
  Menu,
  Palette,
  Plug,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SETTINGS_GROUPS, SETTINGS_SECTIONS } from '../data/settings-defaults';
import type { SettingsSectionId } from '../types/settings.types';

const SECTION_ICONS: Record<SettingsSectionId, React.ComponentType<{ className?: string }>> = {
  general: Settings,
  'university-profile': Building2,
  academic: GraduationCap,
  examination: ClipboardCheck,
  grading: Award,
  results: FileCheck2,
  users: Users,
  'roles-permissions': KeyRound,
  security: Lock,
  notifications: Bell,
  email: Mail,
  payment: CreditCard,
  documents: FileText,
  storage: HardDrive,
  integrations: Plug,
  workflows: GitBranch,
  'audit-compliance': FileCheck2,
  'backup-recovery': DatabaseBackup,
  'dashboard-customization': LayoutDashboard,
  appearance: Palette,
  'system-info': Info,
};

export interface SettingsSidebarProps {
  activeSection: SettingsSectionId;
  onSelectSection: (id: SettingsSectionId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  dirtySections: Set<SettingsSectionId>;
}

export function SettingsSidebar({
  activeSection,
  onSelectSection,
  searchQuery,
  onSearchChange,
  dirtySections,
}: SettingsSidebarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSections = React.useMemo(() => {
    if (!normalizedQuery) return SETTINGS_SECTIONS;
    return SETTINGS_SECTIONS.filter(
      (s) =>
        s.label.toLowerCase().includes(normalizedQuery) ||
        s.description.toLowerCase().includes(normalizedQuery) ||
        s.keywords.some((k) => k.toLowerCase().includes(normalizedQuery)),
    );
  }, [normalizedQuery]);

  const activeMeta = SETTINGS_SECTIONS.find((s) => s.id === activeSection);

  const handleSelect = (id: SettingsSectionId) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search 21 sections..."
            aria-label="Search settings sections"
            className="h-8 w-full rounded-control border border-border bg-surface pl-8 pr-7 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand-blue focus:bg-card focus:outline-none focus:ring-2 focus:ring-focus/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <nav aria-label="Settings categories" className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-6">
        {filteredSections.length === 0 ? (
          <div className="px-3 py-6 text-center text-[12px] text-ink-secondary">
            No settings match &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          SETTINGS_GROUPS.map((group) => {
            const items = filteredSections.filter((s) => s.groupId === group.id);
            if (items.length === 0) return null;
            return (
              <div key={group.id}>
                <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wide text-ink-secondary">
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {items.map((section) => {
                    const Icon = SECTION_ICONS[section.id];
                    const isActive = section.id === activeSection;
                    const isDirty = dirtySections.has(section.id);
                    return (
                      <li key={section.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(section.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded-control px-2.5 py-2 text-left text-[13px] transition-colors',
                            isActive
                              ? 'bg-brand-primary-light font-semibold text-brand-primary'
                              : 'font-medium text-ink-primary hover:bg-surface',
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={cn(
                                'h-4 w-4 shrink-0',
                                isActive ? 'text-brand-primary' : 'text-ink-secondary',
                              )}
                            />
                            <span className="truncate">{section.label}</span>
                          </span>
                          {isDirty && (
                            <span
                              title="Unsaved changes"
                              className="h-2 w-2 shrink-0 rounded-full bg-warning"
                            />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Mobile / Tablet section selector bar */}
      <div className="mb-4 flex items-center justify-between gap-2 rounded-card border border-border bg-card p-2.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control px-2 py-1.5 text-left hover:bg-surface"
        >
          <Menu className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-ink-secondary">Settings section</p>
            <p className="truncate text-[13px] font-semibold text-ink-primary">
              {activeMeta?.label ?? 'General'}
            </p>
          </div>
        </button>
        {dirtySections.size > 0 && (
          <span className="rounded-full bg-status-review-bg px-2 py-0.5 text-[11px] font-medium text-status-review">
            {dirtySections.size} unsaved
          </span>
        )}
      </div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-elevated">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-[14px] font-semibold text-ink-primary">Settings Centre</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="rounded-control p-1 text-ink-secondary hover:bg-surface hover:text-ink-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{navContent}</div>
          </div>
        </div>
      )}

      {/* Desktop sticky sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-4 max-h-[calc(100vh-8rem)] overflow-hidden rounded-card border border-border bg-card shadow-card">
          {navContent}
        </div>
      </aside>
    </>
  );
}
