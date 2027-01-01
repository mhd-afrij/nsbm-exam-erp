import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  ChevronDown,
  Clock,
  Download,
  FileJson,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  UserCog,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export const ROLE_PERSPECTIVES = [
  { value: '', label: 'My Role (Default)' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'HEAD_OF_EXAMS', label: 'Head of Examinations' },
  { value: 'DEAN', label: 'Dean' },
  { value: 'HEAD_OF_DEPARTMENT', label: 'Head of Department' },
  { value: 'LECTURER', label: 'Lecturer' },
  { value: 'EXAMINATION_OFFICER', label: 'Examination Officer' },
  { value: 'STUDENT', label: 'Student' },
] as const;

export interface DashboardHeaderProps {
  lastUpdated?: string | null;
  isLoading?: boolean;
  isSuperAdmin?: boolean;
  roleView?: string;
  activeRole?: string;
  onRoleViewChange?: (role: string) => void;
  onRefresh: () => void;
  onOpenCustomizer: () => void;
  onExportJson: () => void;
  onExportPdf: () => void;
  className?: string;
}

function formatTimestamp(iso?: string | null): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardHeader({
  lastUpdated,
  isLoading = false,
  isSuperAdmin = false,
  roleView = '',
  activeRole,
  onRoleViewChange,
  onRefresh,
  onOpenCustomizer,
  onExportJson,
  onExportPdf,
  className,
}: DashboardHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink-primary">
          Executive Overview
        </h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          University examination performance and operational insights
          {activeRole
            ? ` — ${activeRole
                .replace(/_/g, ' ')
                .toLowerCase()
                .replace(/\b\w/g, (c) => c.toUpperCase())}`
            : '.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[12px] text-ink-secondary"
          title={lastUpdated ? `Last synced: ${lastUpdated}` : 'Live data'}
        >
          <Clock className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
          <span>Updated {formatTimestamp(lastUpdated)}</span>
        </div>

        {isSuperAdmin && onRoleViewChange && (
          <div className="relative inline-flex items-center">
            <UserCog
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-secondary"
              aria-hidden="true"
            />
            <select
              aria-label="Role perspective"
              value={roleView}
              onChange={(e) => onRoleViewChange(e.target.value)}
              className="h-8 rounded-lg border border-border bg-card pl-8 pr-3 text-[12px] font-medium text-ink-primary transition-colors hover:border-border-strong focus:outline-none focus:ring-2 focus:ring-focus"
            >
              {ROLE_PERSPECTIVES.map((r) => (
                <option key={r.value || 'default'} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          className="h-8 border-border bg-card text-ink-primary hover:bg-surface"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5 text-ink-secondary', isLoading && 'animate-spin')}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenCustomizer}
          className="h-8 border-border bg-card text-ink-primary hover:bg-surface"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
          <span>Customize</span>
        </Button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              type="button"
              size="sm"
              className="h-8 bg-brand-primary text-white hover:bg-brand-primary-hover"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 min-w-[176px] rounded-xl border border-border bg-card p-1.5 shadow-lg"
            >
              <DropdownMenu.Item
                onSelect={onExportJson}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink-primary outline-none hover:bg-surface focus:bg-surface"
              >
                <FileJson className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
                <span>Export as JSON</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={onExportPdf}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink-primary outline-none hover:bg-surface focus:bg-surface"
              >
                <Printer className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
