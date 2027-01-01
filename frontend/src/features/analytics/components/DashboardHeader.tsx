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
        'flex flex-col gap-3 border-b border-[#E7ECF2] pb-4 lg:flex-row lg:items-center lg:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#172B4D]">
            Executive Overview
          </h1>
          {activeRole && (
            <span className="inline-flex items-center rounded-full border border-[#E7ECF2] bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-medium text-[#163B65]">
              {activeRole.replace(/_/g, ' ')}
            </span>
          )}
        </div>
        <p className="mt-1 text-[13px] text-[#718096]">
          University examination performance and operational insights.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7ECF2] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] text-[#718096]"
          title={lastUpdated ? `Last synced: ${lastUpdated}` : 'Live data'}
        >
          <Clock className="h-3.5 w-3.5 text-[#718096]" aria-hidden="true" />
          <span>Updated {formatTimestamp(lastUpdated)}</span>
        </div>

        {isSuperAdmin && onRoleViewChange && (
          <div className="relative inline-flex items-center">
            <UserCog
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#718096]"
              aria-hidden="true"
            />
            <select
              aria-label="Role perspective"
              value={roleView}
              onChange={(e) => onRoleViewChange(e.target.value)}
              className="h-8 rounded-lg border border-[#E7ECF2] bg-[#FFFFFF] pl-8 pr-3 text-[12px] font-medium text-[#172B4D] transition-colors hover:border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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
          className="h-8 border-[#E7ECF2] bg-[#FFFFFF] text-[#172B4D] hover:bg-[#F5F7FA]"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5 text-[#718096]', isLoading && 'animate-spin')}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenCustomizer}
          className="h-8 border-[#E7ECF2] bg-[#FFFFFF] text-[#172B4D] hover:bg-[#F5F7FA]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#718096]" aria-hidden="true" />
          <span>Customize</span>
        </Button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              type="button"
              size="sm"
              className="h-8 bg-[#163B65] text-white hover:bg-[#1E4B7F]"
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
              className="z-50 min-w-[176px] rounded-xl border border-[#E7ECF2] bg-[#FFFFFF] p-1.5 shadow-lg"
            >
              <DropdownMenu.Item
                onSelect={onExportJson}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[#172B4D] outline-none hover:bg-[#F5F7FA] focus:bg-[#F5F7FA]"
              >
                <FileJson className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>Export as JSON</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={onExportPdf}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-[#172B4D] outline-none hover:bg-[#F5F7FA] focus:bg-[#F5F7FA]"
              >
                <Printer className="h-3.5 w-3.5 text-[#163B65]" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
