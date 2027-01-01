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
  Palette,
  Plug,
  Settings,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SettingsSectionId, SettingsSectionMeta } from '../types/settings.types';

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

export interface SettingsSectionTabsProps {
  sections: SettingsSectionMeta[];
  activeSection: SettingsSectionId;
  onSelectSection: (id: SettingsSectionId) => void;
  dirtySections: Set<SettingsSectionId>;
}

export function SettingsSectionTabs({
  sections,
  activeSection,
  onSelectSection,
  dirtySections,
}: SettingsSectionTabsProps) {
  return (
    <div className="mb-6">
      {/* Mobile sub-section dropdown */}
      <div className="sm:hidden">
        <label htmlFor="settings-section-select" className="sr-only">
          Settings Section
        </label>
        <select
          id="settings-section-select"
          value={activeSection}
          onChange={(e) => onSelectSection(e.target.value as SettingsSectionId)}
          className="h-10 w-full rounded-control border border-border bg-card px-3 text-[13px] font-medium text-ink-primary focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-focus/20"
        >
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.label}
              {dirtySections.has(section.id) ? ' (Unsaved)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Tablet & Desktop horizontal sub-navigation tabs */}
      <div className="hidden sm:block border-b border-border">
        <nav
          aria-label="Category sections"
          className="-mb-px flex items-center gap-1 overflow-x-auto pb-px"
        >
          {sections.map((section) => {
            const Icon = SECTION_ICONS[section.id];
            const isActive = section.id === activeSection;
            const isDirty = dirtySections.has(section.id);
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => onSelectSection(section.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                  isActive
                    ? 'border-brand-blue text-brand-navy'
                    : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink-primary',
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive ? 'text-brand-blue' : 'text-ink-muted',
                  )}
                  aria-hidden="true"
                />
                <span>{section.label}</span>
                {isDirty && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-status-review"
                    title="Unsaved changes"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
