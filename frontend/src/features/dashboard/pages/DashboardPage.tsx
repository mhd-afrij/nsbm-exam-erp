import * as React from 'react';
import { MotionConfig } from 'framer-motion';
import {
  Download,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import * as Tabs from '@radix-ui/react-tabs';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { DashboardCustomizer, type DashboardSectionVisibility } from '@/features/analytics/components/DashboardCustomizer';
import { DashboardFilterBar } from '@/features/analytics/components/DashboardFilterBar';
import { DrillDownPanel } from '@/features/analytics/components/DrillDownPanel';
import { KPIGrid } from '@/features/analytics/components/KPIGrid';
import { StandardChartsGrid } from '@/features/analytics/components/StandardCharts';
import { AdvancedChartsGrid } from '@/features/analytics/components/AdvancedCharts';
import { OperationalWidgetsGrid } from '@/features/analytics/components/OperationalWidgets';
import {
  useDashboardAnalytics,
  useDashboardTheme,
} from '@/features/analytics/hooks/useDashboardAnalytics';
import {
  exportDataToJson,
  printDashboardPdf,
} from '@/features/analytics/utils/exportUtils';
import type { DrillDownMetric } from '@/features/analytics/types/analytics.types';

const ROLE_PERSPECTIVES = [
  { value: '', label: 'My Role (Default)' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'HEAD_OF_EXAMS', label: 'Head of Examinations' },
  { value: 'DEAN', label: 'Dean' },
  { value: 'HEAD_OF_DEPARTMENT', label: 'Head of Department' },
  { value: 'LECTURER', label: 'Lecturer' },
  { value: 'EXAMINATION_OFFICER', label: 'Examination Officer' },
  { value: 'STUDENT', label: 'Student' },
];

export function DashboardPage() {
  const { user, hasRole } = useAuth();
  const primaryRole = user?.roles?.[0]?.role;
  const isSuperAdmin = hasRole('SUPER_ADMIN');

  const { theme, toggleTheme } = useDashboardTheme();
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

  const [activeTab, setActiveTab] = React.useState('overview');
  const [customizerOpen, setCustomizerOpen] = React.useState(false);
  const [visibility, setVisibility] = React.useState<DashboardSectionVisibility>({
    kpis: true,
    standardCharts: true,
    advancedCharts: true,
    operationalWidgets: true,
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
      setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    [],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-5 dark:text-slate-100">
        {/* Dashboard Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-semibold tracking-tight text-ink-primary dark:text-white">
                NSBM Examination Analytics
              </h1>
              <Badge variant="approved">Live PostgreSQL</Badge>
              {data?.activeRole && (
                <Badge variant="submitted">
                  {data.activeRole.replace(/_/g, ' ')}
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-[13px] text-ink-secondary dark:text-slate-400">
              Welcome back, {user?.fullName ?? 'User'}. Interactive KPIs, cross-filtered charts, and operational monitoring.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <select
                aria-label="Role perspective"
                value={filters.roleView ?? ''}
                onChange={(e) => updateFilter('roleView', e.target.value)}
                className="h-8 rounded-lg border border-border bg-card px-2.5 text-[12px] text-ink-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {ROLE_PERSPECTIVES.map((r) => (
                  <option key={r.value || 'default'} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              title="Toggle light/dark theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCustomizerOpen(true)}
            >
              <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Customize
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (data) exportDataToJson('nsbm-dashboard-snapshot', data);
              }}
              disabled={!data}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              JSON
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={printDashboardPdf}
            >
              Print / PDF
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refresh}
              disabled={isLoading}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>
        </div>

        {/* Global 12-Filter Bar */}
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

        {/* Error / Loading / Ready States */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        {isLoading && !data ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-border bg-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
              <p className="text-[13px] text-ink-secondary">
                Aggregating server-side analytics...
              </p>
            </div>
          </div>
        ) : data ? (
          <Tabs.Root value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <Tabs.List className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1 dark:border-slate-800 dark:bg-slate-900">
              {[
                { id: 'overview', label: 'Executive Overview' },
                { id: 'standard', label: 'Standard Charts' },
                { id: 'advanced', label: 'Advanced BI' },
                { id: 'operations', label: 'Operations & Alerts' },
              ].map((tab) => (
                <Tabs.Trigger
                  key={tab.id}
                  value={tab.id}
                  className="rounded-lg px-3.5 py-1.5 text-[13px] font-medium text-ink-secondary transition-colors data-[state=active]:bg-brand-primary data-[state=active]:text-white dark:text-slate-300"
                >
                  {tab.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>

            <Tabs.Content value="overview" className="space-y-5">
              {visibility.kpis && (
                <KPIGrid data={data} onDrillDown={handleDrillDown} showAll={true} />
              )}
              {visibility.standardCharts && (
                <StandardChartsGrid
                  data={data}
                  theme={theme}
                  onCrossFilter={handleCrossFilter}
                />
              )}
              {visibility.operationalWidgets && (
                <OperationalWidgetsGrid data={data} onDrillDown={handleDrillDown} />
              )}
            </Tabs.Content>

            <Tabs.Content value="standard" className="space-y-5">
              <StandardChartsGrid
                data={data}
                theme={theme}
                onCrossFilter={handleCrossFilter}
              />
            </Tabs.Content>

            <Tabs.Content value="advanced" className="space-y-5">
              <AdvancedChartsGrid data={data} theme={theme} />
            </Tabs.Content>

            <Tabs.Content value="operations" className="space-y-5">
              <OperationalWidgetsGrid data={data} onDrillDown={handleDrillDown} />
            </Tabs.Content>
          </Tabs.Root>
        ) : null}

        {/* Drill-Down Drawer */}
        <DrillDownPanel
          open={drillDown.open}
          metric={drillDown.metric}
          title={drillDown.title}
          filters={filters}
          onClose={() => setDrillDown((d) => ({ ...d, open: false }))}
        />

        {/* Layout Customizer */}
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
