import * as React from 'react';
import {
  Bell,
  GraduationCap,
  Plug,
  ServerCog,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SETTINGS_GROUPS, SETTINGS_SECTIONS } from '../data/settings-defaults';
import type { SettingsGroupId } from '../types/settings.types';

const GROUP_ICONS: Record<SettingsGroupId, React.ComponentType<{ className?: string }>> = {
  'core-academic': GraduationCap,
  'access-security': ShieldCheck,
  communications: Bell,
  integrations: Plug,
  'system-administration': ServerCog,
};

export interface SettingsCategoryNavigationProps {
  activeGroupId: SettingsGroupId;
  onSelectGroup: (groupId: SettingsGroupId) => void;
  dirtyGroups: Set<SettingsGroupId>;
}

export function SettingsCategoryNavigation({
  activeGroupId,
  onSelectGroup,
  dirtyGroups,
}: SettingsCategoryNavigationProps) {
  return (
    <div className="mb-4">
      {/* Mobile category dropdown */}
      <div className="sm:hidden">
        <label htmlFor="settings-category-select" className="sr-only">
          Settings Category
        </label>
        <select
          id="settings-category-select"
          value={activeGroupId}
          onChange={(e) => onSelectGroup(e.target.value as SettingsGroupId)}
          className="h-10 w-full rounded-control border border-border bg-card px-3 text-[13px] font-medium text-ink-primary focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-focus/20"
        >
          {SETTINGS_GROUPS.map((group) => {
            const count = SETTINGS_SECTIONS.filter((s) => s.groupId === group.id).length;
            return (
              <option key={group.id} value={group.id}>
                {group.label} ({count})
              </option>
            );
          })}
        </select>
      </div>

      {/* Tablet & Desktop horizontal category cards */}
      <nav
        aria-label="Settings categories"
        className="hidden sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5"
      >
        {SETTINGS_GROUPS.map((group) => {
          const Icon = GROUP_ICONS[group.id];
          const isActive = group.id === activeGroupId;
          const isDirty = dirtyGroups.has(group.id);
          const sectionCount = SETTINGS_SECTIONS.filter((s) => s.groupId === group.id).length;

          return (
            <button
              key={group.id}
              type="button"
              onClick={() => onSelectGroup(group.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group relative flex items-start gap-3 rounded-card border p-3 text-left transition-all',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                isActive
                  ? 'border-brand-blue bg-card shadow-card ring-1 ring-brand-blue/20'
                  : 'border-border bg-card/70 hover:border-border-strong hover:bg-card',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                  isActive
                    ? 'bg-brand-navy text-white'
                    : 'bg-surface text-ink-secondary group-hover:text-ink-primary',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-1.5">
                  <span
                    className={cn(
                      'truncate text-[13px] font-semibold',
                      isActive ? 'text-brand-navy' : 'text-ink-primary',
                    )}
                  >
                    {group.label}
                  </span>
                  {isDirty && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-status-review"
                      title="Unsaved changes in this category"
                    />
                  )}
                </span>
                <span className="mt-0.5 block text-[11px] text-ink-muted">
                  {sectionCount} {sectionCount === 1 ? 'section' : 'sections'}
                </span>
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
