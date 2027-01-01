import * as React from 'react';
import {
  AlertCircle,
  BarChart3,
  Download,
  FileSpreadsheet,
  Info,
  Maximize2,
  Minimize2,
  Table2,
  X,
} from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Tooltip from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';
import { SkeletonBlock, SkeletonReveal } from '@/components/ui/SkeletonReveal';
import { exportRowsToCsv } from '../utils/exportUtils';

export interface ChartTypeOption {
  value: string;
  label: string;
}

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  infoTooltip?: string;
  isLoading?: boolean;
  error?: string | null;
  isEmpty?: boolean;
  emptyMessage?: string;
  tableRows?: Array<Record<string, unknown>>;
  exportFilename?: string;
  chartTypes?: ChartTypeOption[];
  selectedChartType?: string;
  onChartTypeChange?: (value: string) => void;
  headerActions?: React.ReactNode;
  children: (props: { isFullscreen: boolean }) => React.ReactNode;
  className?: string;
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function ChartCard({
  title,
  subtitle,
  infoTooltip,
  isLoading = false,
  error = null,
  isEmpty = false,
  emptyMessage = 'No examination records available for the selected academic period.',
  tableRows,
  exportFilename = 'nsbm-analytics',
  chartTypes,
  selectedChartType,
  onChartTypeChange,
  headerActions,
  children,
  className,
}: ChartCardProps) {
  const [viewMode, setViewMode] = React.useState<'chart' | 'table'>('chart');
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const chartContainerRef = React.useRef<HTMLDivElement | null>(null);

  const handleExportPng = React.useCallback(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const canvas = container.querySelector('canvas');
    if (canvas) {
      const dataUrl = canvas.toDataURL('image/png');
      triggerDownload(dataUrl, `${exportFilename}.png`);
      return;
    }

    const svg = container.querySelector('svg');
    if (svg) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);
      const svgBlob = new Blob([svgString], {
        type: 'image/svg+xml;charset=utf-8',
      });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const rect = svg.getBoundingClientRect();
        const offscreen = document.createElement('canvas');
        offscreen.width = Math.max(600, Math.round(rect.width * 2));
        offscreen.height = Math.max(320, Math.round(rect.height * 2));
        const ctx = offscreen.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, offscreen.width, offscreen.height);
          ctx.drawImage(img, 0, 0, offscreen.width, offscreen.height);
          triggerDownload(offscreen.toDataURL('image/png'), `${exportFilename}.png`);
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    }
  }, [exportFilename]);

  const handleExportSvg = React.useCallback(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const svg = container.querySelector('svg');
    if (svg) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);
      const blob = new Blob([svgString], {
        type: 'image/svg+xml;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${exportFilename}.svg`);
      URL.revokeObjectURL(url);
      return;
    }

    const canvas = container.querySelector('canvas');
    if (canvas) {
      const dataUrl = canvas.toDataURL('image/png');
      const w = canvas.width || 800;
      const h = canvas.height || 400;
      const svgWrapped = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><image href="${dataUrl}" width="${w}" height="${h}"/></svg>`;
      const blob = new Blob([svgWrapped], {
        type: 'image/svg+xml;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${exportFilename}.svg`);
      URL.revokeObjectURL(url);
    }
  }, [exportFilename]);

  const renderTable = (fullscreen: boolean) => {
    if (!tableRows || tableRows.length === 0) {
      return (
        <div
          className={cn(
            'flex items-center justify-center text-[13px] text-ink-secondary',
            fullscreen ? 'h-[440px]' : 'h-[260px]',
          )}
        >
          {emptyMessage}
        </div>
      );
    }
    const headers = Object.keys(tableRows[0]);
    return (
      <div
        className={cn(
          'overflow-auto rounded-lg border border-border',
          fullscreen ? 'max-h-[440px]' : 'h-[260px]',
        )}
      >
        <table className="w-full border-collapse text-left text-[12px]">
          <thead className="sticky top-0 bg-surface text-ink-secondary">
            <tr>
              {headers.map((h) => (
                <th key={h} className="px-3 py-2 font-semibold capitalize">
                  {h.replace(/([A-Z])/g, ' $1')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tableRows.map((row, i) => (
              <tr key={i} className="hover:bg-surface/70">
                {headers.map((h) => (
                  <td
                    key={h}
                    className="px-3 py-2 tabular-nums text-ink-primary"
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
    const heightClass = fullscreen ? 'h-[440px]' : 'h-[260px]';
    const minHeightClass = fullscreen ? 'min-h-[440px]' : 'min-h-[260px]';

    let resolvedContent: React.ReactNode;
    if (error) {
      resolvedContent = (
        <div
          className={cn(
            'flex flex-col items-center justify-center gap-2 text-center text-[13px] text-status-rejected-text',
            heightClass,
          )}
        >
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      );
    } else if (isEmpty) {
      resolvedContent = (
        <div
          className={cn(
            'flex flex-col items-center justify-center gap-2 px-4 text-center text-[13px] text-ink-secondary',
            heightClass,
          )}
        >
          <FileSpreadsheet className="h-6 w-6 text-[#CBD5E1]" aria-hidden="true" />
          <p className="max-w-xs leading-relaxed">{emptyMessage}</p>
        </div>
      );
    } else if (viewMode === 'table') {
      resolvedContent = renderTable(fullscreen);
    } else {
      resolvedContent = (
        <div
          ref={fullscreen ? undefined : chartContainerRef}
          className={cn('w-full', minHeightClass)}
        >
          {children({ isFullscreen: fullscreen })}
        </div>
      );
    }

    return (
      <SkeletonReveal
        loading={isLoading}
        ariaLabel={`Loading ${title}`}
        skeleton={
          <div className={cn('flex flex-col justify-end gap-3 p-1', heightClass)}>
            <div className="flex flex-1 items-end gap-2">
              {[42, 68, 54, 82, 60, 74, 48].map((pct, i) => (
                <SkeletonBlock
                  key={`bar-${i}`}
                  className="flex-1 rounded-t-md"
                  style={{ height: `${pct}%` }}
                />
              ))}
            </div>
            <SkeletonBlock className="h-2.5 w-full rounded-full" />
          </div>
        }
      >
        {resolvedContent}
      </SkeletonReveal>
    );
  };

  const renderHeader = (fullscreen: boolean) => (
    <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <h3 className="truncate text-[14px] font-semibold text-ink-primary">
            {title}
          </h3>
          {infoTooltip && (
            <Tooltip.Provider delayDuration={200}>
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    aria-label={`Info about ${title}`}
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:text-brand-primary focus:outline-none focus:ring-2 focus:ring-focus"
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content
                    side="top"
                    sideOffset={6}
                    className="z-50 max-w-xs rounded-lg border border-border bg-[#172B4D] px-3 py-2 text-[12px] leading-snug text-white shadow-md"
                  >
                    {infoTooltip}
                    <Tooltip.Arrow className="fill-[#172B4D]" />
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            </Tooltip.Provider>
          )}
        </div>
        {subtitle && (
          <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {chartTypes &&
          chartTypes.length > 1 &&
          selectedChartType &&
          onChartTypeChange && (
            <select
              aria-label={`${title} chart type`}
              value={selectedChartType}
              onChange={(e) => onChartTypeChange(e.target.value)}
              className="mr-1 h-7 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-ink-primary focus:outline-none focus:ring-2 focus:ring-focus"
            >
              {chartTypes.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

        {headerActions}

        {tableRows && tableRows.length > 0 && (
          <button
            type="button"
            onClick={() =>
              setViewMode((m) => (m === 'chart' ? 'table' : 'chart'))
            }
            title={
              viewMode === 'chart' ? 'Switch to table view' : 'Switch to chart view'
            }
            aria-label={
              viewMode === 'chart' ? 'Switch to table view' : 'Switch to chart view'
            }
            className={cn(
              'inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-focus',
              viewMode === 'table'
                ? 'bg-[#EBF3FB] text-brand-primary'
                : 'text-ink-secondary hover:bg-surface hover:text-ink-primary',
            )}
          >
            {viewMode === 'chart' ? (
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              title="Export chart"
              aria-label={`Export ${title}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary focus:outline-none focus:ring-2 focus:ring-focus"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="z-50 min-w-[144px] rounded-lg border border-border bg-card p-1 text-[12px] shadow-lg"
            >
              {viewMode === 'chart' && !isEmpty && !isLoading && !error && (
                <>
                  <DropdownMenu.Item
                    onSelect={handleExportPng}
                    className="cursor-pointer rounded px-2.5 py-1.5 text-ink-primary outline-none hover:bg-surface"
                  >
                    Export PNG
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={handleExportSvg}
                    className="cursor-pointer rounded px-2.5 py-1.5 text-ink-primary outline-none hover:bg-surface"
                  >
                    Export SVG
                  </DropdownMenu.Item>
                </>
              )}
              {tableRows && tableRows.length > 0 && (
                <DropdownMenu.Item
                  onSelect={() => exportRowsToCsv(exportFilename, tableRows)}
                  className="cursor-pointer rounded px-2.5 py-1.5 text-ink-primary outline-none hover:bg-surface"
                >
                  Export CSV
                </DropdownMenu.Item>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <button
          type="button"
          onClick={() => setIsFullscreen((v) => !v)}
          title={fullscreen ? 'Close fullscreen' : 'Expand fullscreen'}
          aria-label={fullscreen ? 'Close fullscreen' : 'Expand fullscreen'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary focus:outline-none focus:ring-2 focus:ring-focus"
        >
          {fullscreen ? (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          ) : isFullscreen ? (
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
          'flex flex-col rounded-[12px] border border-border bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]',
          className,
        )}
      >
        {renderHeader(false)}
        <div className="flex-1 p-4">{renderBody(false)}</div>
      </div>

      {isFullscreen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B4D]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-[12px] border border-border bg-card shadow-2xl overscroll-contain">
            {renderHeader(true)}
            <div className="flex-1 overflow-auto p-6 overscroll-contain">
              {renderBody(true)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
