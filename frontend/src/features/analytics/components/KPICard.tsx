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
  className?: string;
}

const STATUS_DOT: Record<KpiStatus, string> = {
  healthy: 'bg-emerald-500',
  warning: 'bg-amber-500',
  critical: 'bg-red-500',
  neutral: 'bg-slate-400',
};

const STATUS_RING: Record<KpiStatus, string> = {
  healthy: 'border-emerald-500/20',
  warning: 'border-amber-500/30',
  critical: 'border-red-500/30',
  neutral: 'border-border',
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
        'group relative flex flex-col justify-between rounded-xl border bg-card p-4 text-left shadow-sm transition-colors dark:bg-slate-900/90 dark:border-slate-800',
        STATUS_RING[status],
        isInteractive &&
          'cursor-pointer hover:border-brand-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary active:scale-[0.99]',
        className,
      )}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn('h-2 w-2 shrink-0 rounded-full', STATUS_DOT[status])}
            aria-hidden="true"
          />
          <span className="truncate text-[13px] font-medium text-ink-secondary dark:text-slate-300">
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
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink-primary dark:text-slate-400"
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </TooltipPrimitive.Trigger>
                <TooltipPrimitive.Portal>
                  <TooltipPrimitive.Content
                    sideOffset={6}
                    className="z-50 max-w-xs rounded-lg border border-border bg-slate-900 px-3 py-2 text-[12px] text-white shadow-lg"
                  >
                    {tooltip}
                    <TooltipPrimitive.Arrow className="fill-slate-900" />
                  </TooltipPrimitive.Content>
                </TooltipPrimitive.Portal>
              </TooltipPrimitive.Root>
            </TooltipPrimitive.Provider>
          )}
        </div>
        {icon && (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-primary-light text-brand-primary dark:bg-brand-primary/20 dark:text-blue-300">
            {icon}
          </div>
        )}
      </div>

      {/* Main Value + Sparkline */}
      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[24px] font-semibold leading-tight tracking-tight text-ink-primary tabular-nums dark:text-white">
            {value}
          </div>
          {subtitle && (
            <p className="mt-0.5 truncate text-[12px] text-ink-muted dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>

        {sparkData.length > 1 && (
          <div className="h-10 w-20 shrink-0" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkData}>
                <Line
                  type="monotone"
                  dataKey="v"
                  stroke="#1B5FA8"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Progress Bar / Target vs Actual */}
      {typeof progress === 'number' && (
        <div className="mt-3 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-ink-secondary dark:text-slate-400">
            <span>{target ? `Target: ${target.label}` : 'Progress'}</span>
            <span className="font-medium tabular-nums">
              {Math.min(100, Math.max(0, progress)).toFixed(1)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={cn(
                'h-full rounded-full transition-transform',
                status === 'critical'
                  ? 'bg-red-500'
                  : status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-brand-primary',
              )}
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer: Delta / Comparison / Drill-down cue */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          {typeof deltaPercent === 'number' ? (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 font-medium tabular-nums',
                deltaPercent > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : deltaPercent < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-ink-muted',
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
            <span className="text-ink-muted dark:text-slate-400">{dataTag}</span>
          )}
          {comparisonLabel && (
            <span className="text-ink-muted dark:text-slate-400">
              {comparisonLabel}
            </span>
          )}
        </div>
        {isInteractive && (
          <span className="font-medium text-brand-primary opacity-80 group-hover:opacity-100 dark:text-blue-400">
            Drill down
          </span>
        )}
      </div>
    </div>
  );
}
