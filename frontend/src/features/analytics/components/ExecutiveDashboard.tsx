import * as React from 'react';
import { MotionConfig } from 'framer-motion';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/Button';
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
  type DashboardSectionVisibility,
} from './DashboardCustomizer';
import { DashboardFilterBar } from './DashboardFilterBar';
import { DashboardHeader } from './DashboardHeader';
import { DrillDownPanel } from './DrillDownPanel';
import { KPISection } from './KPISection';
import { OperationalWidgetsGrid } from './OperationalWidgets';
import { SecondaryMetrics } from './SecondaryMetrics';
import { StandardChartsGrid } from './StandardCharts';

const VISIBILITY_STORAGE_KEY = 'nsbm_dashboard_visibility_v1';

export function ExecutiveDashboard() {
  const { user, hasRole } = useAuth();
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

  const [activeTab, setActiveTab] = React.useState<AnalyticsTabId>('overview');
  const [customizerOpen, setCustomizerOpen] = React.useState(false);
  const [visibility, setVisibility] = React.useState<DashboardSectionVisibility>(() => {
    const defaults: DashboardSectionVisibility = {
      kpis: true,
      standardCharts: true,
      advancedCharts: true,
      operationalWidgets: true,
    };
    if (typeof window === 'undefined') return defaults;
    try {
      const raw = localStorage.getItem(VISIBILITY_STORAGE_KEY);
      return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<DashboardSectionVisibility>) } : defaults;
    } catch {
      return defaults;
    }
  });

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

  const toggleSection = React.useCallback(
    (key: keyof DashboardSectionVisibility) => {
      setVisibility((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        try {
          localStorage.setItem(VISIBILITY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-5 bg-[#F5F7FA] text-[#172B4D]">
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
          onUpdateFilter={updateFilter}
          onReset={resetFilters}
          onSaveView={saveView}
          onApplyView={applyView}
          onDeleteView={deleteView}
        />

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#DC5555]"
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

        {isLoading && !data ? (
          <div className="flex h-72 items-center justify-center rounded-[12px] border border-[#E7ECF2] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#163B65] border-t-transparent" />
              <p className="text-[13px] text-[#718096]">
                Loading university examination analytics...
              </p>
            </div>
          </div>
        ) : !data ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-[12px] border border-[#E7ECF2] bg-[#FFFFFF] p-6 text-center shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <p className="text-[14px] font-medium text-[#172B4D]">
              No examination records available for the selected academic period.
            </p>
            <p className="text-[12px] text-[#718096]">
              Adjust your active filters or refresh to load the latest records.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {visibility.kpis && (
              <>
                <KPISection
                  data={data}
                  onDrillDown={handleDrillDown}
                  showAll={true}
                />
                <SecondaryMetrics
                  data={data}
                  onDrillDown={handleDrillDown}
                  defaultExpanded={false}
                  showAll={true}
                />
              </>
            )}

            <AnalyticsTabs value={activeTab} onValueChange={setActiveTab}>
              <AnalyticsTabContent value="overview" className="space-y-5">
                {visibility.standardCharts && (
                  <StandardChartsGrid
                    data={data}
                    theme="light"
                    tab="overview"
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
                    theme="light"
                    tab="academic"
                    onCrossFilter={handleCrossFilter}
                  />
                )}
              </AnalyticsTabContent>

              <AnalyticsTabContent value="examination" className="space-y-5">
                {visibility.standardCharts && (
                  <StandardChartsGrid
                    data={data}
                    theme="light"
                    tab="examination"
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
                  <AdvancedChartsGrid data={data} theme="light" />
                )}
              </AnalyticsTabContent>
            </AnalyticsTabs>
          </div>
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
          onToggle={toggleSection}
          onClose={() => setCustomizerOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
