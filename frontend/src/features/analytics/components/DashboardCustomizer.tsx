import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Columns2,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface DashboardSectionVisibility {
  kpis: boolean;
  secondaryMetrics?: boolean;
  standardCharts: boolean;
  advancedCharts: boolean;
  operationalWidgets: boolean;
}

export type WidgetWidth = 'half' | 'full';

export interface DashboardWidgetConfig {
  id: string;
  label: string;
  section: keyof DashboardSectionVisibility;
  visible: boolean;
  width: WidgetWidth;
}

export interface DashboardLayoutConfig {
  visibility: DashboardSectionVisibility;
  widgets: DashboardWidgetConfig[];
}

const STORAGE_KEY = 'nsbm_dashboard_layout_v1';

export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayoutConfig = {
  visibility: {
    kpis: true,
    secondaryMetrics: true,
    standardCharts: true,
    advancedCharts: true,
    operationalWidgets: true,
  },
  widgets: [
    {
      id: 'registrationTrends',
      label: 'Registration & Semester Trends',
      section: 'standardCharts',
      visible: true,
      width: 'half',
    },
    {
      id: 'gradeDistribution',
      label: 'Grade Distribution',
      section: 'standardCharts',
      visible: true,
      width: 'half',
    },
    {
      id: 'facultyPerformance',
      label: 'Faculty Performance',
      section: 'standardCharts',
      visible: true,
      width: 'half',
    },
    {
      id: 'registrationFunnel',
      label: 'Examination Registration Funnel',
      section: 'standardCharts',
      visible: true,
      width: 'half',
    },
    {
      id: 'gpaPerformance',
      label: 'GPA & Academic Performance',
      section: 'standardCharts',
      visible: true,
      width: 'full',
    },
    {
      id: 'advancedHeatmap',
      label: 'Department & Course Matrix',
      section: 'advancedCharts',
      visible: true,
      width: 'half',
    },
    {
      id: 'advancedSankey',
      label: 'Student Progression & Appeals Flow',
      section: 'advancedCharts',
      visible: true,
      width: 'half',
    },
    {
      id: 'operationalAlerts',
      label: 'Operational Alerts & Approval Pipeline',
      section: 'operationalWidgets',
      visible: true,
      width: 'half',
    },
    {
      id: 'upcomingExamsTimeline',
      label: 'Upcoming Exams & Activity Timeline',
      section: 'operationalWidgets',
      visible: true,
      width: 'half',
    },
  ],
};

function loadSavedLayout(): DashboardLayoutConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DASHBOARD_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<DashboardLayoutConfig>;
    return {
      visibility: {
        ...DEFAULT_DASHBOARD_LAYOUT.visibility,
        ...(parsed.visibility ?? {}),
      },
      widgets:
        Array.isArray(parsed.widgets) && parsed.widgets.length > 0
          ? parsed.widgets
          : DEFAULT_DASHBOARD_LAYOUT.widgets,
    };
  } catch {
    return DEFAULT_DASHBOARD_LAYOUT;
  }
}

export function useDashboardLayout() {
  const [layout, setLayout] = React.useState<DashboardLayoutConfig>(loadSavedLayout);

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // Ignore storage quota errors
    }
  }, [layout]);

  const toggleSection = React.useCallback(
    (key: keyof DashboardSectionVisibility) => {
      setLayout((prev) => ({
        ...prev,
        visibility: {
          ...prev.visibility,
          [key]: !prev.visibility[key],
        },
      }));
    },
    [],
  );

  const toggleWidget = React.useCallback((id: string) => {
    setLayout((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) =>
        w.id === id ? { ...w, visible: !w.visible } : w,
      ),
    }));
  }, []);

  const moveWidget = React.useCallback((id: string, direction: 'up' | 'down') => {
    setLayout((prev) => {
      const idx = prev.widgets.findIndex((w) => w.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.widgets.length) return prev;
      const next = [...prev.widgets];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, widgets: next };
    });
  }, []);

  const resizeWidget = React.useCallback((id: string, width: WidgetWidth) => {
    setLayout((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, width } : w)),
    }));
  }, []);

  const resetLayout = React.useCallback(() => {
    setLayout(DEFAULT_DASHBOARD_LAYOUT);
  }, []);

  return {
    layout,
    toggleSection,
    toggleWidget,
    moveWidget,
    resizeWidget,
    resetLayout,
  };
}

export interface DashboardCustomizerProps {
  open: boolean;
  visibility: DashboardSectionVisibility;
  onToggle: (key: keyof DashboardSectionVisibility) => void;
  onClose: () => void;
  widgets?: DashboardWidgetConfig[];
  onToggleWidget?: (id: string) => void;
  onMoveWidget?: (id: string, direction: 'up' | 'down') => void;
  onResizeWidget?: (id: string, width: WidgetWidth) => void;
  onResetLayout?: () => void;
}

export function DashboardCustomizer({
  open,
  visibility,
  onToggle,
  onClose,
  widgets,
  onToggleWidget,
  onMoveWidget,
  onResizeWidget,
  onResetLayout,
}: DashboardCustomizerProps) {
  const [localLayout, setLocalLayout] = React.useState<DashboardLayoutConfig>(loadSavedLayout);

  React.useEffect(() => {
    if (open) {
      setLocalLayout(loadSavedLayout());
    }
  }, [open]);

  if (!open) return null;

  const activeWidgets = widgets ?? localLayout.widgets;

  const handleMove = (id: string, direction: 'up' | 'down') => {
    if (onMoveWidget) {
      onMoveWidget(id, direction);
      return;
    }
    setLocalLayout((prev) => {
      const idx = prev.widgets.findIndex((w) => w.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.widgets.length) return prev;
      const next = [...prev.widgets];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      const updated = { ...prev, widgets: next };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const handleResize = (id: string, width: WidgetWidth) => {
    if (onResizeWidget) {
      onResizeWidget(id, width);
      return;
    }
    setLocalLayout((prev) => {
      const updated = {
        ...prev,
        widgets: prev.widgets.map((w) => (w.id === id ? { ...w, width } : w)),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const handleToggleWidget = (id: string) => {
    if (onToggleWidget) {
      onToggleWidget(id);
      return;
    }
    setLocalLayout((prev) => {
      const updated = {
        ...prev,
        widgets: prev.widgets.map((w) =>
          w.id === id ? { ...w, visible: !w.visible } : w,
        ),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const handleReset = () => {
    if (onResetLayout) {
      onResetLayout();
      return;
    }
    setLocalLayout(DEFAULT_DASHBOARD_LAYOUT);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DASHBOARD_LAYOUT));
    } catch {
      // ignore
    }
  };

  const sectionItems: Array<{
    key: keyof DashboardSectionVisibility;
    label: string;
    desc: string;
  }> = [
    {
      key: 'kpis',
      label: 'Primary KPI Overview (6 metrics)',
      desc: 'Students, registrations, eligibility, upcoming exams, approvals, and published results',
    },
    {
      key: 'secondaryMetrics',
      label: 'Secondary Metrics (11 metrics)',
      desc: 'Expandable operational & academic KPIs including GPA, pass rate, and hall utilization',
    },
    {
      key: 'standardCharts',
      label: 'Standard BI Charts',
      desc: 'Grade distribution, trends, funnel, and faculty performance',
    },
    {
      key: 'advancedCharts',
      label: 'Advanced Analytics',
      desc: 'Heatmap, Sankey, Pareto, treemap, radar, and scatter visualizations',
    },
    {
      key: 'operationalWidgets',
      label: 'Operational Widgets',
      desc: 'Alerts, approval pipeline, upcoming exams, activity timeline, and system health',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B4D]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Customize dashboard layout"
    >
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-ink-primary">
              Customize Dashboard Layout
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customizer"
            className="rounded-lg p-1 text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Section Visibility */}
          <div>
            <h3 className="mb-2.5 text-[12px] font-semibold text-ink-secondary">
              Visible Sections
            </h3>
            <div className="space-y-2">
              {sectionItems.map((item) => {
                const checked = visibility[item.key] ?? true;
                return (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggle(item.key)}
                      className="mt-0.5 h-4 w-4 rounded border-border-strong text-brand-primary focus:ring-focus"
                    />
                    <div>
                      <div className="text-[13px] font-medium text-ink-primary">
                        {item.label}
                      </div>
                      <div className="text-[11.5px] text-ink-secondary">{item.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Widget Order & Width */}
          <div>
            <h3 className="mb-2.5 text-[12px] font-semibold text-ink-secondary">
              Widget Order &amp; Width
            </h3>
            <div className="space-y-1.5">
              {activeWidgets.map((widget, idx) => (
                <div
                  key={widget.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={widget.visible}
                      onChange={() => handleToggleWidget(widget.id)}
                      className="h-3.5 w-3.5 rounded border-border-strong text-brand-primary"
                    />
                    <span className="truncate text-[12.5px] font-medium text-ink-primary">
                      {widget.label}
                    </span>
                  </label>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleResize(
                          widget.id,
                          widget.width === 'half' ? 'full' : 'half',
                        )
                      }
                      title={
                        widget.width === 'half'
                          ? 'Switch to full width'
                          : 'Switch to half width'
                      }
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                        widget.width === 'full'
                          ? 'border-brand-primary/40 bg-brand-primary-light text-[var(--faculty-dark,#0F2947)]'
                          : 'border-border bg-surface text-ink-secondary hover:text-ink-primary',
                      )}
                    >
                      {widget.width === 'full' ? (
                        <>
                          <Maximize2 className="h-3 w-3" aria-hidden="true" />
                          <span>Full</span>
                        </>
                      ) : (
                        <>
                          <Columns2 className="h-3 w-3" aria-hidden="true" />
                          <span>Half</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(widget.id, 'up')}
                      aria-label={`Move ${widget.label} up`}
                      className="rounded-md border border-border p-1 text-ink-secondary hover:bg-surface hover:text-ink-primary disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeWidgets.length - 1}
                      onClick={() => handleMove(widget.id, 'down')}
                      aria-label={`Move ${widget.label} down`}
                      className="rounded-md border border-border p-1 text-ink-secondary hover:bg-surface hover:text-ink-primary disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border px-5 py-3.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset defaults</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            className="bg-brand-primary text-white hover:bg-brand-primary-hover"
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
