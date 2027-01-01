import * as React from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface DashboardSectionVisibility {
  kpis: boolean;
  standardCharts: boolean;
  advancedCharts: boolean;
  operationalWidgets: boolean;
}

interface DashboardCustomizerProps {
  open: boolean;
  visibility: DashboardSectionVisibility;
  onToggle: (key: keyof DashboardSectionVisibility) => void;
  onClose: () => void;
}

export function DashboardCustomizer({
  open,
  visibility,
  onToggle,
  onClose,
}: DashboardCustomizerProps) {
  if (!open) return null;

  const items: Array<{ key: keyof DashboardSectionVisibility; label: string; desc: string }> = [
    { key: 'kpis', label: 'KPI Command Grid (17 metrics)', desc: 'All student, exam, grading, GPA, and utilization KPIs' },
    { key: 'standardCharts', label: 'Standard BI Charts', desc: 'Grade distribution, trends, funnel, radar, scatter, gauge, waterfall' },
    { key: 'advancedCharts', label: 'Advanced Analytics', desc: 'Sankey, Pareto, decomposition tree, treemap, sunburst, heatmap, box plot' },
    { key: 'operationalWidgets', label: 'Operational Widgets', desc: 'Alerts, approval pipeline, upcoming exams, activity timeline, system health' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Customize dashboard sections"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl overscroll-contain dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-border pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-brand-primary" />
            <h2 className="text-[15px] font-semibold text-ink-primary dark:text-white">
              Customize Dashboard Layout
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customizer"
            className="rounded p-1 text-ink-muted hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {items.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-surface/60 dark:border-slate-800 dark:hover:bg-slate-800/50"
            >
              <input
                type="checkbox"
                checked={visibility[item.key]}
                onChange={() => onToggle(item.key)}
                className="mt-0.5 h-4 w-4 rounded border-border text-brand-primary"
              />
              <div>
                <div className="text-[13px] font-medium text-ink-primary dark:text-white">
                  {item.label}
                </div>
                <div className="text-[11px] text-ink-muted">{item.desc}</div>
              </div>
            </label>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <Button type="button" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
