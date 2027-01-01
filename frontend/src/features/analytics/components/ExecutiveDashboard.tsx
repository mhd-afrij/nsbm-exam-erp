import * as React from 'react';
import { MotionConfig } from 'framer-motion';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useFacultyTheme } from '@/lib/faculty-theme-context';
import { Button } from '@/components/ui/Button';
import { SkeletonBlock, SkeletonLine, SkeletonReveal } from '@/components/ui/SkeletonReveal';
import { useDashboardAnalytics } from '../hooks/useDashboardAnalytics';
import {
  exportDataToJson,
  printDashboardPdf,
} from '../utils/exportUtils';
import type { DrillDownMetric } from '../types/analytics.types';
import { AnalyticsTabContent, AnalyticsTabs, type AnalyticsTabId } from './AnalyticsTabs';
import { AdvancedChartsGrid } from './AdvancedCharts';
import {
  DashboardCustomizer,
  useDashboardLayout,
} from './DashboardCustomizer';
import { DashboardFilterBar } from './DashboardFilterBar';
import { DashboardHeader } from './DashboardHeader';
import { DrillDownPanel } from './DrillDownPanel';
import { KPISection } from './KPISection';
import { OperationalWidgetsGrid } from './OperationalWidgets';
import { SecondaryMetrics } from './SecondaryMetrics';
import { StandardChartsGrid } from './StandardCharts';

export function ExecutiveDashboard() {
  const { user, hasRole } = useAuth();
  const { activeFacultyId, colorMode, facultyCode, theme, setFacultyCode } = useFacultyTheme();
  const primaryRole = user?.roles?.[0]?.role;
  const isSuperAdmin = hasRole('SUPER_ADMIN');

  const {
    filters,
    filterOptions,
    data,
    isLoading,
    error,
    savedViews,
    updateFilter,
    resetFilters,
    refresh,
    saveView,
    applyView,
    deleteView,
  } = useDashboardAnalytics(primaryRole);

  // Sync global faculty switcher selection into dashboard filters without page reload
  const prevFacultyIdRef = React.useRef<string | null | undefined>(undefined);
  React.useEffect(() => {
    if (prevFacultyIdRef.current !== activeFacultyId) {
      prevFacultyIdRef.current = activeFacultyId;
      updateFilter('facultyId', activeFacultyId ?? undefined);
    }
  }, [activeFacultyId, updateFilter]);

  const [activeTab, setActiveTab] = React.useState<AnalyticsTabId>('overview');
  const [customizerOpen, setCustomizerOpen] = React.useState(false);
  const {
    layout,
    toggleSection,
    toggleWidget,
    moveWidget,
    resizeWidget,
    resetLayout,
  } = useDashboardLayout();
  const visibility = layout.visibility;

  const standardLayoutState = React.useMemo(() => {
    const idMap: Record<string, string> = {
      registrationTrends: 'registration-trends',
      gradeDistribution: 'grade-distribution',
      facultyPerformance: 'faculty-performance',
      registrationFunnel: 'registration-funnel',
      gpaPerformance: 'gpa-academic-performance',
    };
    const order = layout.widgets
      .filter((w) => w.visible && idMap[w.id])
      .map((w) => idMap[w.id]);
    const widths: Record<string, 'half' | 'full'> = {};
    for (const w of layout.widgets) {
      if (idMap[w.id]) widths[idMap[w.id]] = w.width;
    }
    return { order, widths };
  }, [layout.widgets]);

  const [drillDown, setDrillDown] = React.useState<{
    open: boolean;
    metric: DrillDownMetric | null;
    title: string;
  }>({ open: false, metric: null, title: '' });

  const handleDrillDown = React.useCallback(
    (metric: DrillDownMetric, title: string) => {
      setDrillDown({ open: true, metric, title });
    },
    [],
  );

  const handleCrossFilter = React.useCallback(
    (key: 'gradeCategory' | 'facultyId', value: string) => {
      updateFilter(key, filters[key] === value ? undefined : value);
    },
    [filters, updateFilter],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-5 bg-surface text-ink-primary dark:bg-slate-950 dark:text-slate-100">
        <DashboardHeader
          lastUpdated={data?.systemHealth?.lastUpdated ?? null}
          isLoading={isLoading}
          isSuperAdmin={isSuperAdmin}
          roleView={filters.roleView ?? ''}
          activeRole={data?.activeRole}
          onRoleViewChange={(role) => updateFilter('roleView', role)}
          onRefresh={refresh}
          onOpenCustomizer={() => setCustomizerOpen(true)}
          onExportJson={() => {
            if (data) exportDataToJson('nsbm-dashboard-snapshot', data);
          }}
          onExportPdf={printDashboardPdf}
        />

        <DashboardFilterBar
          filters={filters}
          options={filterOptions}
          savedViews={savedViews}
          activeFacultyLabel={facultyCode === 'ALL' ? null : `${theme.code} · ${theme.shortName}`}
          onClearFacultyScope={() => setFacultyCode('ALL')}
          onUpdateFilter={updateFilter}
          onReset={resetFilters}
          onSaveView={saveView}
          onApplyView={applyView}
          onDeleteView={deleteView}
        />

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-status-rejected-border bg-status-rejected-bg px-4 py-3 text-[13px] text-status-rejected-text dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={refresh}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        )}

        {!data && !isLoading ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-[12px] border border-border bg-card p-6 text-center shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[14px] font-medium text-ink-primary dark:text-slate-100">
              No examination records available for the selected academic period.
            </p>
            <p className="text-[12px] text-ink-secondary dark:text-slate-400">
              Adjust your active filters or refresh to load the latest records.
            </p>
          </div>
        ) : (
          <SkeletonReveal
            loading={isLoading && !data}
            ariaLabel="Loading university examination analytics"
            skeleton={
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={`kpi-skel-${idx}`}
                      className="flex min-h-[140px] flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(23,43,77,0.04)] dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <SkeletonLine width="2/3" />
                        <SkeletonBlock className="h-6 w-6 rounded-lg" />
                      </div>
                      <SkeletonBlock className="h-7 w-1/2 rounded-md" />
                      <SkeletonLine width="1/2" className="h-3" />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <SkeletonBlock key={`tab-skel-${idx}`} className="h-9 w-36 rounded-lg" />
                  ))}
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  {Array.from({ length: 2 }).map((_, idx) => (
                    <div
                      key={`chart-skel-${idx}`}
                      className="space-y-4 rounded-[12px] border border-border bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="space-y-2 border-b border-border pb-3 dark:border-slate-800">
                        <SkeletonLine width="1/3" className="h-4" />
                        <SkeletonLine width="1/2" className="h-3" />
                      </div>
                      <SkeletonBlock className="h-[260px] w-full rounded-lg" />
                    </div>
                  ))}
                </div>
              </div>
            }
          >
            {data ? (
              <div className="space-y-5">
                {visibility.kpis && (
                  <KPISection
                    data={data}
                    onDrillDown={handleDrillDown}
                    showAll={true}
                  />
                )}
                {(visibility.secondaryMetrics ?? true) && (
                  <SecondaryMetrics
                    data={data}
                    onDrillDown={handleDrillDown}
                    defaultExpanded={false}
                    showAll={true}
                  />
                )}

                <AnalyticsTabs value={activeTab} onValueChange={setActiveTab}>
                  <AnalyticsTabContent value="overview" className="space-y-5">
                    {visibility.standardCharts && (
                      <StandardChartsGrid
                        data={data}
                        theme={colorMode}
                        tab="overview"
                        layoutState={standardLayoutState}
                        onCrossFilter={handleCrossFilter}
                      />
                    )}
                    {visibility.operationalWidgets && (
                      <OperationalWidgetsGrid
                        data={data}
                        onDrillDown={handleDrillDown}
                      />
                    )}
                  </AnalyticsTabContent>

                  <AnalyticsTabContent value="academic" className="space-y-5">
                    {visibility.standardCharts && (
                      <StandardChartsGrid
                        data={data}
                        theme={colorMode}
                        tab="academic"
                        layoutState={standardLayoutState}
                        onCrossFilter={handleCrossFilter}
                      />
                    )}
                  </AnalyticsTabContent>

                  <AnalyticsTabContent value="examination" className="space-y-5">
                    {visibility.standardCharts && (
                      <StandardChartsGrid
                        data={data}
                        theme={colorMode}
                        tab="examination"
                        layoutState={standardLayoutState}
                        onCrossFilter={handleCrossFilter}
                      />
                    )}
                    {visibility.operationalWidgets && (
                      <OperationalWidgetsGrid
                        data={data}
                        onDrillDown={handleDrillDown}
                      />
                    )}
                  </AnalyticsTabContent>

                  <AnalyticsTabContent value="advanced" className="space-y-5">
                    {visibility.advancedCharts && (
                      <AdvancedChartsGrid data={data} theme={colorMode} />
                    )}
                  </AnalyticsTabContent>
                </AnalyticsTabs>
              </div>
            ) : (
              <div className="min-h-[480px]" aria-hidden="true" />
            )}
          </SkeletonReveal>
        )}

        <DrillDownPanel
          open={drillDown.open}
          metric={drillDown.metric}
          title={drillDown.title}
          filters={filters}
          onClose={() => setDrillDown((d) => ({ ...d, open: false }))}
        />

        <DashboardCustomizer
          open={customizerOpen}
          visibility={visibility}
          widgets={layout.widgets}
          onToggle={toggleSection}
          onToggleWidget={toggleWidget}
          onMoveWidget={moveWidget}
          onResizeWidget={resizeWidget}
          onResetLayout={resetLayout}
          onClose={() => setCustomizerOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
