import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { SETTINGS_GROUPS, SETTINGS_SECTIONS } from '../data/settings-defaults';
import type { SettingsSectionId } from '../types/settings.types';

export interface SettingsHeaderProps {
  activeGroupLabel: string;
  activeSectionLabel: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectSection: (id: SettingsSectionId) => void;
  canManage: boolean;
  isLoading: boolean;
  lastSyncedAt: Date | null;
  totalDirtyCount: number;
  onSync: () => void;
}

export function SettingsSearch({
  searchQuery,
  onSearchChange,
  onSelectSection,
}: {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectSection: (id: SettingsSectionId) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const normalized = searchQuery.trim().toLowerCase();
  const matches = React.useMemo(() => {
    if (!normalized) return [];
    return SETTINGS_SECTIONS.filter(
      (s) =>
        s.label.toLowerCase().includes(normalized) ||
        s.description.toLowerCase().includes(normalized) ||
        s.keywords.some((k) => k.toLowerCase().includes(normalized)),
    ).slice(0, 8);
  }, [normalized]);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full sm:w-72">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        value={searchQuery}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onSearchChange(e.target.value);
          setOpen(true);
        }}
        placeholder="Search settings & policies..."
        aria-label="Search settings"
        className="h-9 w-full rounded-control border border-border bg-card pl-9 pr-8 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-focus/20"
      />
      {searchQuery && (
        <button
          type="button"
          onClick={() => {
            onSearchChange('');
            setOpen(false);
          }}
          aria-label="Clear settings search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {open && normalized.length > 0 && (
        <div
          role="listbox"
          aria-label="Matching settings sections"
          className="absolute right-0 z-40 mt-1.5 w-full min-w-[290px] overflow-hidden rounded-card border border-border bg-card shadow-lg"
        >
          {matches.length === 0 ? (
            <div className="px-4 py-3 text-[12px] text-ink-secondary">
              No settings match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-border overflow-y-auto">
              {matches.map((item) => {
                const group = SETTINGS_GROUPS.find((g) => g.id === item.groupId);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSection(item.id);
                        setOpen(false);
                      }}
                      className="flex w-full flex-col gap-0.5 px-3.5 py-2.5 text-left transition-colors hover:bg-surface"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-ink-primary">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-ink-muted">{group?.label}</span>
                      </div>
                      <span className="line-clamp-1 text-[11.5px] text-ink-secondary">
                        {item.description}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function SettingsSyncStatus({
  lastSyncedAt,
  totalDirtyCount,
  isLoading,
}: {
  lastSyncedAt: Date | null;
  totalDirtyCount: number;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-secondary">
        <Clock className="h-3.5 w-3.5 animate-spin text-brand-blue" aria-hidden="true" />
        <span>Syncing...</span>
      </span>
    );
  }

  if (totalDirtyCount > 0) {
    return (
      <Badge variant="review" icon={<Clock className="h-3 w-3" aria-hidden="true" />}>
        {totalDirtyCount} unsaved {totalDirtyCount === 1 ? 'section' : 'sections'}
      </Badge>
    );
  }

  return (
    <Badge variant="approved" icon={<CheckCircle2 className="h-3 w-3" aria-hidden="true" />}>
      {lastSyncedAt
        ? `Synced ${lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'All changes saved'}
    </Badge>
  );
}

export function SettingsHeader({
  activeGroupLabel,
  activeSectionLabel,
  searchQuery,
  onSearchChange,
  onSelectSection,
  canManage,
  isLoading,
  lastSyncedAt,
  totalDirtyCount,
  onSync,
}: SettingsHeaderProps) {
  return (
    <header className="mb-5 space-y-4">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Settings breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[12px] text-ink-secondary"
      >
        <Link to="/dashboard" className="hover:text-ink-primary">
          Dashboard
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
        <span>Settings</span>
        <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
        <span>{activeGroupLabel}</span>
        <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
        <span className="font-medium text-ink-primary">{activeSectionLabel}</span>
      </nav>

      {/* Title, Status & Global Settings Search */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-semibold tracking-tight text-ink-primary">
              Settings &amp; Configuration
            </h1>
            <SettingsSyncStatus
              lastSyncedAt={lastSyncedAt}
              totalDirtyCount={totalDirtyCount}
              isLoading={isLoading}
            />
            {!canManage && (
              <Badge variant="review" icon={<ShieldAlert className="h-3 w-3" aria-hidden="true" />}>
                Read-only
              </Badge>
            )}
          </div>
          <p className="text-[13px] text-ink-secondary">
            Manage university policies, grading scales, RBAC permissions, approval workflows, and system integrations.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SettingsSearch
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSelectSection={onSelectSection}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={onSync}
            isLoading={isLoading}
            className={cn('h-9 shrink-0')}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sync</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
