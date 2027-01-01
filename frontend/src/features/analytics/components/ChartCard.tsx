import * as React from 'react';
import {
  Download,
  Maximize2,
  Minimize2,
  Table2,
  BarChart3,
  AlertCircle,
} from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';
import {
  exportDataToJson,
  exportRowsToCsv,
  exportRowsToExcelTsv,
} from '../utils/exportUtils';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  isLoading?: boolean;
  error?: string | null;
  isEmpty?: boolean;
  emptyMessage?: string;
  tableRows?: Array<Record<string, unknown>>;
  exportFilename?: string;
  headerActions?: React.ReactNode;
  children: (props: { isFullscreen: boolean }) => React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  isLoading = false,
  error = null,
  isEmpty = false,
  emptyMessage = 'No records match the current filters.',
  tableRows,
  exportFilename = 'nsbm-analytics',
  headerActions,
  children,
  className,
}: ChartCardProps) {
  const [viewMode, setViewMode] = React.useState<'chart' | 'table'>('chart');
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const renderTable = () => {
    if (!tableRows || tableRows.length === 0) {
      return (
        <div className="flex h-56 items-center justify-center text-[13px] text-ink-muted">
          No tabular rows available for this view.
        </div>
      );
    }
    const headers = Object.keys(tableRows[0]);
    return (
      <div className="max-h-72 overflow-auto rounded-lg border border-border dark:border-slate-800">
        <table className="w-full border-collapse text-left text-[12px]">
          <thead className="sticky top-0 bg-surface text-ink-secondary dark:bg-slate-800 dark:text-slate-300">
            <tr>
              {headers.map((h) => (
                <th key={h} className="px-3 py-2 font-semibold capitalize">
                  {h.replace(/([A-Z])/g, ' $1')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border dark:divide-slate-800">
            {tableRows.map((row, i) => (
              <tr
                key={i}
                className="hover:bg-surface/60 dark:hover:bg-slate-800/40"
              >
                {headers.map((h) => (
                  <td
                    key={h}
                    className="px-3 py-2 text-ink-primary tabular-nums dark:text-slate-200"
                  >
                    {String(row[h] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderBody = (fullscreen: boolean) => {
    if (isLoading) {
      return (
        <div className="flex h-64 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
        </div>
      );
    }
    if (error) {
      return (
        <div className="flex h-64 flex-col items-center justify-center gap-2 text-center text-[13px] text-red-600 dark:text-red-400">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      );
    }
    if (isEmpty) {
      return (
        <div className="flex h-64 items-center justify-center text-center text-[13px] text-ink-muted dark:text-slate-400">
          {emptyMessage}
        </div>
      );
    }
    if (viewMode === 'table') {
      return renderTable();
    }
    return children({ isFullscreen: fullscreen });
  };

  const cardHeader = (
    <div className="flex items-start justify-between gap-2 border-b border-border/70 px-4 py-3 dark:border-slate-800">
      <div className="min-w-0">
        <h3 className="truncate text-[14px] font-semibold text-ink-primary dark:text-white">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 truncate text-[12px] text-ink-muted dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {headerActions}
        {tableRows && tableRows.length > 0 && (
          <button
            type="button"
            onClick={() =>
              setViewMode((m) => (m === 'chart' ? 'table' : 'chart'))
            }
            title={viewMode === 'chart' ? 'Switch to table' : 'Switch to chart'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink-primary dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {viewMode === 'chart' ? (
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}

        {tableRows && tableRows.length > 0 && (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                title="Export chart data"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink-primary dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                className="z-50 min-w-[140px] rounded-lg border border-border bg-card p-1 text-[12px] shadow-md dark:border-slate-700 dark:bg-slate-900"
              >
                <DropdownMenu.Item
                  onSelect={() => exportRowsToCsv(exportFilename, tableRows)}
                  className="cursor-pointer rounded px-2.5 py-1.5 text-ink-primary outline-none hover:bg-surface dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Export CSV
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => exportRowsToExcelTsv(exportFilename, tableRows)}
                  className="cursor-pointer rounded px-2.5 py-1.5 text-ink-primary outline-none hover:bg-surface dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Export Excel (.xls)
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => exportDataToJson(exportFilename, tableRows)}
                  className="cursor-pointer rounded px-2.5 py-1.5 text-ink-primary outline-none hover:bg-surface dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Export JSON
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}

        <button
          type="button"
          onClick={() => setIsFullscreen((v) => !v)}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink-primary dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div
        className={cn(
          'flex flex-col rounded-xl border border-border bg-card shadow-sm dark:border-slate-800 dark:bg-slate-900/90',
          className,
        )}
      >
        {cardHeader}
        <div className="p-4">{renderBody(false)}</div>
      </div>

      {isFullscreen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl overscroll-contain dark:border-slate-800 dark:bg-slate-900">
            {cardHeader}
            <div className="flex-1 overflow-auto p-6 overscroll-contain">
              {renderBody(true)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
