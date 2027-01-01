import * as React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Info,
  Minus,
} from 'lucide-react';
import { Line, LineChart, ResponsiveContainer } from 'recharts';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';

export type KpiStatus = 'healthy' | 'warning' | 'critical' | 'neutral';

export interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Percentage change vs previous period */
  deltaPercent?: number | null;
  comparisonLabel?: string;
  /** Sparkline numeric series */
  sparkline?: number[];
  /** Target vs actual comparison */
  target?: { value: number; label: string } | null;
  /** Progress bar (0 - 100) */
  progress?: number | null;
  status?: KpiStatus;
  tooltip?: string;
  dataTag?: 'Actual' | 'Calculated';
  onDrillDown?: () => void;
  compact?: boolean;
  className?: string;
}

const STATUS_DOT: Record<KpiStatus, string> = {
  healthy: 'bg-[#16A36A]',
  warning: 'bg-[#E9A23B]',
  critical: 'bg-[#DC5555]',
  neutral: 'bg-[#94A3B8]',
};

const PROGRESS_FILL: Record<KpiStatus, string> = {
  healthy: 'bg-[#16A36A]',
  warning: 'bg-[#E9A23B]',
  critical: 'bg-[#DC5555]',
  neutral: 'bg-[#2563EB]',
};

export function KPICard({
  title,
  value,
  subtitle,
  icon,
  deltaPercent,
  comparisonLabel,
  sparkline,
  target,
  progress,
  status = 'neutral',
  tooltip,
  dataTag = 'Actual',
  onDrillDown,
  compact = false,
  className,
}: KPICardProps) {
  const sparkData = React.useMemo(
    () => (sparkline ?? []).map((v, i) => ({ i, v })),
    [sparkline],
  );

  const isInteractive = Boolean(onDrillDown);

  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={onDrillDown}
      onKeyDown={(e) => {
        if (isInteractive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onDrillDown?.();
        }
      }}
      className={cn(
        'group relative flex h-full flex-col justify-between rounded-xl border border-[#E7ECF2] bg-[#FFFFFF] text-left shadow-[0_1px_2px_rgba(23,43,77,0.04)] transition-colors',
        compact ? 'min-h-[116px] p-3.5' : 'min-h-[140px] p-4',
        isInteractive &&
          'cursor-pointer hover:border-[#2563EB]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]',
        className,
      )}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn('h-2 w-2 shrink-0 rounded-full', STATUS_DOT[status])}
            aria-hidden="true"
          />
          <span className="truncate text-[12.5px] font-medium text-[#718096]">
            {title}
          </span>
          {tooltip && (
            <TooltipPrimitive.Provider delayDuration={150}>
              <TooltipPrimitive.Root>
                <TooltipPrimitive.Trigger asChild>
                  <button
                    type="button"
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Details for ${title}`}
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[#94A3B8] hover:text-[#172B4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </TooltipPrimitive.Trigger>
                <TooltipPrimitive.Portal>
                  <TooltipPrimitive.Content
                    sideOffset={6}
                    className="z-50 max-w-xs rounded-lg border border-[#E7ECF2] bg-[#172B4D] px-3 py-2 text-[12px] leading-snug text-white shadow-lg"
                  >
                    {tooltip}
                    <TooltipPrimitive.Arrow className="fill-[#172B4D]" />
                  </TooltipPrimitive.Content>
                </TooltipPrimitive.Portal>
              </TooltipPrimitive.Root>
            </TooltipPrimitive.Provider>
          )}
        </div>
        {icon && (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F5F7FA] text-[#163B65]">
            {icon}
          </div>
        )}
      </div>

      {/* Main Value + Sparkline */}
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div
            className={cn(
              'font-semibold leading-tight tracking-tight text-[#172B4D] tabular-nums',
              compact ? 'text-[21px]' : 'text-[24px]',
            )}
          >
            {value}
          </div>
          {subtitle && (
            <p className="mt-0.5 truncate text-[11.5px] text-[#718096]">
              {subtitle}
            </p>
          )}
        </div>

        {sparkData.length > 1 && (
          <div className="h-9 w-16 shrink-0" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkData}>
                <Line
                  type="monotone"
                  dataKey="v"
                  stroke="#2563EB"
                  strokeWidth={1.75}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Optional Target / Progress Bar */}
      {typeof progress === 'number' && (
        <div className="mt-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#718096]">
            <span>{target ? `Target: ${target.label}` : 'Progress'}</span>
            <span className="font-medium text-[#172B4D] tabular-nums">
              {Math.min(100, Math.max(0, progress)).toFixed(1)}%
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
            <div
              className={cn('h-full rounded-full', PROGRESS_FILL[status])}
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer: Delta / Data Tag / Drill-down cue */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E7ECF2] pt-2 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5">
          {typeof deltaPercent === 'number' ? (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 font-medium tabular-nums',
                deltaPercent > 0
                  ? 'text-[#16A36A]'
                  : deltaPercent < 0
                    ? 'text-[#DC5555]'
                    : 'text-[#718096]',
              )}
            >
              {deltaPercent > 0 ? (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : deltaPercent < 0 ? (
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {Math.abs(deltaPercent).toFixed(1)}%
            </span>
          ) : (
            <span className="text-[#718096]">{dataTag}</span>
          )}
          {comparisonLabel && (
            <span className="truncate text-[#718096]">{comparisonLabel}</span>
          )}
        </div>
        {isInteractive && (
          <span className="shrink-0 font-medium text-[#2563EB] opacity-80 transition-opacity group-hover:opacity-100">
            Details
          </span>
        )}
      </div>
    </div>
  );
}
