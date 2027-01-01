import * as React from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { fetchDrillDown } from '../services/analytics.service';
import type {
  DashboardFilterState,
  DrillDownMetric,
  DrillDownResponse,
} from '../types/analytics.types';

interface DrillDownPanelProps {
  open: boolean;
  metric: DrillDownMetric | null;
  title: string;
  filters: DashboardFilterState;
  onClose: () => void;
}

export function DrillDownPanel({
  open,
  metric,
  title,
  filters,
  onClose,
}: DrillDownPanelProps) {
  const [page, setPage] = React.useState(1);
  const [data, setData] = React.useState<DrillDownResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPage(1);
  }, [metric]);

  React.useEffect(() => {
    if (!open || !metric) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    fetchDrillDown(metric, filters, page, 20)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load drill-down records.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, metric, filters, page]);

  if (!open || !metric) return null;

  const flatRows = (data?.items ?? []).map((item) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(item)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out[k] = JSON.stringify(v);
      } else {
        out[k] = String(v ?? '—');
      }
    }
    return out;
  });

  const columns = flatRows.length > 0 ? Object.keys(flatRows[0]) : [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Drill down: ${title}`}
    >
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-border bg-card shadow-2xl overscroll-contain dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-[16px] font-semibold text-ink-primary dark:text-white">
              {title} — Drill-down Records
            </h2>
            <p className="text-[12px] text-ink-muted">
              {data ? `${data.total} matching record(s)` : 'Loading records...'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drill-down panel"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 overscroll-contain">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
            </div>
          ) : error ? (
            <p className="text-[13px] text-red-600 dark:text-red-400">{error}</p>
          ) : flatRows.length === 0 ? (
            <p className="py-12 text-center text-[13px] text-ink-muted">
              No records found for this metric.
            </p>
          ) : (
            <div className="overflow-auto rounded-lg border border-border dark:border-slate-800">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead className="bg-surface text-ink-secondary dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    {columns.map((col) => (
                      <th key={col} className="px-3 py-2 font-semibold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border dark:divide-slate-800">
                  {flatRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-surface/60 dark:hover:bg-slate-800/40">
                      {columns.map((col) => (
                        <td
                          key={col}
                          className="max-w-[220px] truncate px-3 py-2 text-ink-primary dark:text-slate-200"
                          title={row[col]}
                        >
                          {row[col]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-[12px] dark:border-slate-800">
          <span className="text-ink-muted tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
