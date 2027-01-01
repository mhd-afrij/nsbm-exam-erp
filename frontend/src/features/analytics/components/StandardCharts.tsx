import * as React from 'react';
import type { EChartsOption } from 'echarts';
import {
  ArrowDown,
  ArrowUp,
  Maximize,
  Minimize,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getFacultyTheme } from '@/lib/faculty-theme';
import { cn } from '@/lib/utils';
import { useFacultyTheme } from '@/lib/faculty-theme-context';
import type { DashboardAnalyticsResponse } from '../types/analytics.types';
import { ChartCard } from './ChartCard';
import { EChartBox } from './EChartBox';

export type StandardChartTab = 'overview' | 'academic' | 'examination';

export interface WidgetLayoutState {
  order: string[];
  widths: Record<string, 'half' | 'full'>;
}

interface ChartSectionProps {
  data: DashboardAnalyticsResponse;
  theme?: 'light' | 'dark';
  tab?: StandardChartTab;
  onCrossFilter?: (key: 'gradeCategory' | 'facultyId', value: string) => void;
  layoutState?: WidgetLayoutState;
  onMoveWidget?: (id: string, direction: 'up' | 'down') => void;
  onToggleWidgetWidth?: (id: string) => void;
}

const TAB_DEFAULT_WIDGETS: Record<StandardChartTab, string[]> = {
  overview: [
    'registration-trends',
    'grade-distribution',
    'faculty-performance',
    'registration-funnel',
  ],
  academic: [
    'gpa-academic-performance',
    'grade-distribution',
    'faculty-performance',
    'department-performance',
  ],
  examination: [
    'registration-funnel',
    'operational-progress',
    'appeals-donut',
    'hall-utilization',
  ],
};

function useLocalWidgetLayout(storageKey: string, defaultIds: string[]) {
  const [layout, setLayout] = React.useState<WidgetLayoutState>(() => {
    if (typeof window === 'undefined') {
      return { order: defaultIds, widths: {} };
    }
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as WidgetLayoutState;
        const mergedOrder = [
          ...parsed.order.filter((id) => defaultIds.includes(id)),
          ...defaultIds.filter((id) => !parsed.order.includes(id)),
        ];
        return { order: mergedOrder, widths: parsed.widths ?? {} };
      }
    } catch {
      // Ignore malformed storage
    }
    return { order: defaultIds, widths: {} };
  });

  const persist = React.useCallback(
    (next: WidgetLayoutState) => {
      setLayout(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    },
    [storageKey],
  );

  const moveWidget = React.useCallback(
    (id: string, direction: 'up' | 'down') => {
      const idx = layout.order.indexOf(id);
      if (idx === -1) return;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= layout.order.length) return;
      const nextOrder = [...layout.order];
      [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
      persist({ ...layout, order: nextOrder });
    },
    [layout, persist],
  );

  const toggleWidth = React.useCallback(
    (id: string) => {
      const current = layout.widths[id] ?? 'half';
      persist({
        ...layout,
        widths: {
          ...layout.widths,
          [id]: current === 'half' ? 'full' : 'half',
        },
      });
    },
    [layout, persist],
  );

  return { layout, moveWidget, toggleWidth };
}

export function StandardChartsGrid({
  data,
  theme,
  tab = 'overview',
  onCrossFilter,
  layoutState: externalLayout,
  onMoveWidget: externalMove,
  onToggleWidgetWidth: externalToggleWidth,
}: ChartSectionProps) {
  const { theme: facultyTheme, colorMode } = useFacultyTheme();
  const effectiveMode = theme ?? colorMode;
  const isDark = effectiveMode === 'dark';

  const chartColors = React.useMemo(
    () => [
      facultyTheme.primary,
      facultyTheme.secondary,
      '#16A36A',
      '#E9A23B',
      facultyTheme.dark,
      '#DC5555',
    ],
    [facultyTheme],
  );

  const gridStroke = isDark ? '#334155' : '#E7ECF2';
  const axisLabelColor = isDark ? '#94A3B8' : '#718096';
  const cardBorderColor = isDark ? '#0F172A' : '#FFFFFF';

  const echartsTooltipStyle = React.useMemo(
    () => ({
      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
      borderColor: isDark ? '#334155' : '#E7ECF2',
      textStyle: { color: isDark ? '#F1F5F9' : '#172B4D', fontSize: 12 },
    }),
    [isDark],
  );

  const rechartsTooltipProps = React.useMemo(
    () => ({
      contentStyle: {
        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
        borderColor: isDark ? '#334155' : '#E7ECF2',
        borderRadius: '8px',
        color: isDark ? '#F1F5F9' : '#172B4D',
        fontSize: '12px',
      },
      itemStyle: { color: isDark ? '#E2E8F0' : '#172B4D' },
      labelStyle: { color: isDark ? '#94A3B8' : '#718096', fontWeight: 600 },
    }),
    [isDark],
  );

  const defaultIds = TAB_DEFAULT_WIDGETS[tab];
  const local = useLocalWidgetLayout(`nsbm_std_layout_${tab}_v1`, defaultIds);

  const order = externalLayout
    ? [
        ...externalLayout.order.filter((id) => defaultIds.includes(id)),
        ...defaultIds.filter((id) => !externalLayout.order.includes(id)),
      ]
    : local.layout.order;
  const widths = externalLayout?.widths ?? local.layout.widths;
  const moveWidget = externalMove ?? local.moveWidget;
  const toggleWidth = externalToggleWidth ?? local.toggleWidth;

  const [trendChartType, setTrendChartType] = React.useState<'area' | 'line' | 'bar'>('area');
  const [gradeChartType, setGradeChartType] = React.useState<'donut' | 'bar'>('donut');

  const gradeDonutOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)', ...echartsTooltipStyle },
      legend: { bottom: 0, type: 'scroll', textStyle: { color: axisLabelColor, fontSize: 11 } },
      series: [
        {
          name: 'Grade Distribution',
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '43%'],
          itemStyle: { borderColor: cardBorderColor, borderWidth: 2 },
          label: { show: false },
          data: data.gradeDistribution.map((g, idx) => ({
            name: g.grade,
            value: g.count,
            itemStyle: { color: chartColors[idx % chartColors.length] },
          })),
        },
      ],
    }),
    [data.gradeDistribution, chartColors, axisLabelColor, cardBorderColor, echartsTooltipStyle],
  );

  const gradeBarOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'axis', ...echartsTooltipStyle },
      grid: { left: 40, right: 16, top: 20, bottom: 32 },
      xAxis: {
        type: 'category',
        data: data.gradeDistribution.map((g) => g.grade),
        axisLabel: { color: axisLabelColor, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: axisLabelColor, fontSize: 11 },
        splitLine: { lineStyle: { color: gridStroke } },
      },
      series: [
        {
          name: 'Students',
          type: 'bar',
          data: data.gradeDistribution.map((g) => g.count),
          itemStyle: { color: facultyTheme.primary, borderRadius: [4, 4, 0, 0] },
        },
      ],
    }),
    [data.gradeDistribution, facultyTheme.primary, axisLabelColor, gridStroke, echartsTooltipStyle],
  );

  const funnelOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c}', ...echartsTooltipStyle },
      series: [
        {
          name: 'Registration Funnel',
          type: 'funnel',
          left: '10%',
          width: '80%',
          top: 16,
          bottom: 16,
          sort: 'descending',
          label: { show: true, position: 'inside', color: '#FFFFFF', fontSize: 11 },
          data: data.registrationFunnel.map((item, idx) => ({
            name: item.stage,
            value: item.count,
            itemStyle: { color: chartColors[idx % chartColors.length] },
          })),
        },
      ],
    }),
    [data.registrationFunnel, chartColors, echartsTooltipStyle],
  );

  const appealsDonutOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)', ...echartsTooltipStyle },
      legend: { bottom: 0, type: 'scroll', textStyle: { color: axisLabelColor, fontSize: 11 } },
      series: [
        {
          name: 'Appeals',
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '43%'],
          itemStyle: { borderColor: cardBorderColor, borderWidth: 2 },
          data: data.appealsSummary.map((a, idx) => ({
            name: a.status.replace(/_/g, ' '),
            value: a.count,
            itemStyle: { color: chartColors[idx % chartColors.length] },
          })),
        },
      ],
    }),
    [data.appealsSummary, chartColors, axisLabelColor, cardBorderColor, echartsTooltipStyle],
  );

  const operationalProgressItems = React.useMemo(() => {
    const totalStudents = Math.max(1, data.kpis.totalStudents);
    const totalPapers = Math.max(
      1,
      data.paperPipeline.reduce((acc, p) => acc + p.count, 0),
    );
    const approvedPapers =
      data.paperPipeline.find((p) => p.status.toLowerCase().includes('approv'))
        ?.count ?? 0;
    const totalGrades = Math.max(
      1,
      data.gradePipeline.reduce((acc, g) => acc + g.count, 0),
    );
    const publishedGrades =
      data.gradePipeline.find((g) => g.status.toLowerCase().includes('publish'))
        ?.count ?? data.kpis.publishedResults;

    return [
      {
        label: 'Student Registration Coverage',
        value: Math.min(100, (data.kpis.registeredStudents / totalStudents) * 100),
        detail: `${data.kpis.registeredStudents} / ${data.kpis.totalStudents}`,
        color: facultyTheme.primary,
      },
      {
        label: 'Question Paper Approval Progress',
        value: Math.min(100, (approvedPapers / totalPapers) * 100),
        detail: `${approvedPapers} / ${totalPapers} papers`,
        color: facultyTheme.secondary,
      },
      {
        label: 'Grade Verification & Publication',
        value: Math.min(100, (publishedGrades / totalGrades) * 100),
        detail: `${publishedGrades} / ${totalGrades} sheets`,
        color: '#16A36A',
      },
      {
        label: 'Examination Hall Utilization',
        value: Math.min(100, data.kpis.hallUtilizationRate),
        detail: `${data.kpis.hallUtilizationRate.toFixed(1)}% allocated`,
        color: '#E9A23B',
      },
    ];
  }, [data, facultyTheme.primary, facultyTheme.secondary]);

  const renderLayoutActions = (id: string, index: number, total: number) => {
    const isFull = widths[id] === 'full';
    return (
      <div className="mr-1 flex items-center gap-0.5 border-r border-border pr-1.5">
        <button
          type="button"
          onClick={() => moveWidget(id, 'up')}
          disabled={index === 0}
          title="Move widget up"
          aria-label="Move widget up"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-secondary hover:bg-surface hover:text-ink-primary disabled:opacity-30"
        >
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => moveWidget(id, 'down')}
          disabled={index === total - 1}
          title="Move widget down"
          aria-label="Move widget down"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-secondary hover:bg-surface hover:text-ink-primary disabled:opacity-30"
        >
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => toggleWidth(id)}
          title={isFull ? 'Switch to half width' : 'Switch to full width'}
          aria-label={isFull ? 'Switch to half width' : 'Switch to full width'}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-secondary hover:bg-surface hover:text-ink-primary"
        >
          {isFull ? (
            <Minimize className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Maximize className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  };

  const renderWidget = (id: string, index: number) => {
    const actions = renderLayoutActions(id, index, order.length);

    switch (id) {
      case 'registration-trends':
        return (
          <ChartCard
            title="Registration & Semester Trends"
            subtitle="Semester progression of examination volume and GPA"
            infoTooltip="Tracks examination count and average GPA across academic semesters."
            isEmpty={data.semesterTrends.length === 0}
            tableRows={data.semesterTrends}
            exportFilename="registration-semester-trends"
            chartTypes={[
              { value: 'area', label: 'Area' },
              { value: 'line', label: 'Line' },
              { value: 'bar', label: 'Bar' },
            ]}
            selectedChartType={trendChartType}
            onChartTypeChange={(v) => setTrendChartType(v as 'area' | 'line' | 'bar')}
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <div style={{ height: isFullscreen ? 440 : 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  {trendChartType === 'bar' ? (
                    <BarChart data={data.semesterTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="semester" tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <YAxis tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <Tooltip {...rechartsTooltipProps} />
                      <Legend />
                      <Bar dataKey="records" name="Registrations / Records" fill={facultyTheme.primary} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="exams" name="Examinations" fill={facultyTheme.secondary} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : trendChartType === 'line' ? (
                    <LineChart data={data.semesterTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="semester" tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <YAxis yAxisId="left" domain={[0, 4]} tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <Tooltip {...rechartsTooltipProps} />
                      <Legend />
                      <Line yAxisId="left" type="monotone" dataKey="avgGpa" name="Avg GPA" stroke={facultyTheme.primary} strokeWidth={2} dot={{ r: 3 }} />
                      <Line yAxisId="right" type="monotone" dataKey="exams" name="Examinations" stroke={facultyTheme.secondary} strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  ) : (
                    <AreaChart data={data.semesterTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="semester" tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <YAxis yAxisId="left" domain={[0, 4]} tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: axisLabelColor }} />
                      <Tooltip {...rechartsTooltipProps} />
                      <Legend />
                      <Area yAxisId="left" type="monotone" dataKey="avgGpa" name="Avg GPA" stroke={facultyTheme.primary} fill={facultyTheme.primary} fillOpacity={0.14} />
                      <Area yAxisId="right" type="monotone" dataKey="exams" name="Examinations" stroke={facultyTheme.secondary} fill={facultyTheme.secondary} fillOpacity={0.14} />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        );

      case 'grade-distribution':
        return (
          <ChartCard
            title="Grade Distribution"
            subtitle="Click any grade segment to cross-filter dashboard"
            infoTooltip="Distribution of published examination grades across all filtered records."
            isEmpty={data.gradeDistribution.length === 0}
            tableRows={data.gradeDistribution}
            exportFilename="grade-distribution"
            chartTypes={[
              { value: 'donut', label: 'Donut' },
              { value: 'bar', label: 'Bar' },
            ]}
            selectedChartType={gradeChartType}
            onChartTypeChange={(v) => setGradeChartType(v as 'donut' | 'bar')}
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox
                option={gradeChartType === 'donut' ? gradeDonutOption : gradeBarOption}
                height={isFullscreen ? 440 : 260}
                theme={effectiveMode}
                onChartClick={(p) => {
                  if (typeof p.name === 'string') {
                    onCrossFilter?.('gradeCategory', p.name);
                  }
                }}
              />
            )}
          </ChartCard>
        );

      case 'faculty-performance':
        return (
          <ChartCard
            title="Faculty Performance Comparison"
            subtitle="Pass rate vs examination attendance (%)"
            infoTooltip="Compares pass rate and attendance rate across faculties."
            isEmpty={data.facultyPerformance.length === 0}
            tableRows={data.facultyPerformance}
            exportFilename="faculty-performance"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <div style={{ height: isFullscreen ? 440 : 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.facultyPerformance}
                    onClick={(state) => {
                      const code = state?.activeLabel;
                      const match = data.facultyPerformance.find((f) => f.code === code);
                      if (match) onCrossFilter?.('facultyId', match.facultyId);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="code" tick={{ fontSize: 11, fill: axisLabelColor }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisLabelColor }} />
                    <Tooltip {...rechartsTooltipProps} />
                    <Legend />
                    <Bar dataKey="passRate" name="Pass %" fill="#2563EB" radius={[4, 4, 0, 0]}>
                      {data.facultyPerformance.map((entry) => (
                        <Cell
                          key={entry.facultyId || entry.code}
                          fill={getFacultyTheme(entry.code).primary}
                        />
                      ))}
                    </Bar>
                    <Bar
                      dataKey="attendanceRate"
                      name="Attendance %"
                      fill={isDark ? '#64748B' : '#94A3B8'}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        );

      case 'registration-funnel':
        return (
          <ChartCard
            title="Examination Registration Funnel"
            subtitle="Cohort progression from enrollment to attendance"
            infoTooltip="Conversion stages from total cohort to eligible, registered, and seated examinees."
            isEmpty={data.registrationFunnel.every((r) => r.count === 0)}
            tableRows={data.registrationFunnel}
            exportFilename="registration-funnel"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox
                option={funnelOption}
                height={isFullscreen ? 440 : 260}
                theme={effectiveMode}
              />
            )}
          </ChartCard>
        );

      case 'gpa-academic-performance':
        return (
          <ChartCard
            title="GPA & Academic Performance"
            subtitle="Semester-over-semester GPA trajectory"
            infoTooltip="Average GPA across academic semesters alongside graded record volume."
            isEmpty={data.semesterTrends.length === 0}
            tableRows={data.semesterTrends}
            exportFilename="gpa-academic-performance"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <div style={{ height: isFullscreen ? 440 : 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.semesterTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="semester" tick={{ fontSize: 11, fill: axisLabelColor }} />
                    <YAxis domain={[0, 4]} tick={{ fontSize: 11, fill: axisLabelColor }} />
                    <Tooltip {...rechartsTooltipProps} />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="avgGpa"
                      name="Average GPA"
                      stroke={facultyTheme.primary}
                      fill={facultyTheme.secondary}
                      fillOpacity={0.14}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        );

      case 'department-performance':
        return (
          <ChartCard
            title="Department Academic Performance"
            subtitle="Average marks and pass rate by department"
            infoTooltip="Department-level comparison of average marks and pass percentages."
            isEmpty={data.departmentPerformance.length === 0}
            tableRows={data.departmentPerformance}
            exportFilename="department-performance"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <div style={{ height: isFullscreen ? 440 : 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.departmentPerformance.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="departmentName" tick={{ fontSize: 10, fill: axisLabelColor }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisLabelColor }} />
                    <Tooltip {...rechartsTooltipProps} />
                    <Legend />
                    <Bar dataKey="avgMark" name="Avg Mark" fill={facultyTheme.secondary} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="passRate" name="Pass %" fill="#16A36A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        );

      case 'operational-progress':
        return (
          <ChartCard
            title="Operational Progress"
            subtitle="Completion milestones across examination workflows"
            infoTooltip="Live completion percentages for registration, paper moderation, grading, and hall allocation."
            tableRows={operationalProgressItems.map((i) => ({
              milestone: i.label,
              percent: Number(i.value.toFixed(1)),
              detail: i.detail,
            }))}
            exportFilename="operational-progress"
            headerActions={actions}
          >
            {() => (
              <div className="flex h-[260px] flex-col justify-center space-y-4">
                {operationalProgressItems.map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#172B4D] dark:text-slate-100">
                        {item.label}
                      </span>
                      <span className="tabular-nums text-[#718096] dark:text-slate-400">
                        {item.detail} ({item.value.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5F7FA] dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${Math.max(2, item.value)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ChartCard>
        );

      case 'appeals-donut':
        return (
          <ChartCard
            title="Appeals Status Breakdown"
            subtitle={`Avg resolution: ${data.avgResolutionHours.toFixed(1)}h`}
            infoTooltip="Breakdown of student grade appeals by review status."
            isEmpty={data.appealsSummary.every((a) => a.count === 0)}
            tableRows={data.appealsSummary}
            exportFilename="appeals-breakdown"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox
                option={appealsDonutOption}
                height={isFullscreen ? 440 : 260}
                theme={effectiveMode}
              />
            )}
          </ChartCard>
        );

      case 'hall-utilization':
        return (
          <ChartCard
            title="Hall Capacity Utilization"
            subtitle="Allocated seats vs capacity across examination halls"
            infoTooltip="Compares seat allocation against hall capacity for scheduled examinations."
            isEmpty={data.hallUtilization.length === 0}
            tableRows={data.hallUtilization}
            exportFilename="hall-utilization"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <div style={{ height: isFullscreen ? 440 : 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.hallUtilization.slice(0, 8)}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="hallName" tick={{ fontSize: 10, fill: axisLabelColor }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisLabelColor }} />
                    <Tooltip {...rechartsTooltipProps} />
                    <Bar
                      dataKey="utilizationPercent"
                      name="Utilization %"
                      fill={facultyTheme.primary}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        );

      default:
        return null;
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {order.map((id, index) => {
        const isFull = widths[id] === 'full';
        return (
          <div
            key={id}
            className={cn(isFull ? 'lg:col-span-12' : 'lg:col-span-6')}
          >
            {renderWidget(id, index)}
          </div>
        );
      })}
    </div>
  );
}
