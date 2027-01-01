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
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/utils';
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

const EXEC_COLORS = [
  '#163B65',
  '#2563EB',
  '#16A36A',
  '#E9A23B',
  '#7C3AED',
  '#DC5555',
];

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
  theme = 'light',
  tab = 'overview',
  onCrossFilter,
  layoutState: externalLayout,
  onMoveWidget: externalMove,
  onToggleWidgetWidth: externalToggleWidth,
}: ChartSectionProps) {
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
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0, type: 'scroll', textStyle: { color: '#718096', fontSize: 11 } },
      series: [
        {
          name: 'Grade Distribution',
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '43%'],
          itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
          label: { show: false },
          data: data.gradeDistribution.map((g, idx) => ({
            name: g.grade,
            value: g.count,
            itemStyle: { color: EXEC_COLORS[idx % EXEC_COLORS.length] },
          })),
        },
      ],
    }),
    [data.gradeDistribution],
  );

  const gradeBarOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 16, top: 20, bottom: 32 },
      xAxis: {
        type: 'category',
        data: data.gradeDistribution.map((g) => g.grade),
        axisLabel: { color: '#718096', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: '#718096', fontSize: 11 },
        splitLine: { lineStyle: { color: '#E7ECF2' } },
      },
      series: [
        {
          name: 'Students',
          type: 'bar',
          data: data.gradeDistribution.map((g) => g.count),
          itemStyle: { color: '#163B65', borderRadius: [4, 4, 0, 0] },
        },
      ],
    }),
    [data.gradeDistribution],
  );

  const funnelOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c}' },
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
            itemStyle: { color: EXEC_COLORS[idx % EXEC_COLORS.length] },
          })),
        },
      ],
    }),
    [data.registrationFunnel],
  );

  const appealsDonutOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0, type: 'scroll', textStyle: { color: '#718096', fontSize: 11 } },
      series: [
        {
          name: 'Appeals',
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '43%'],
          itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
          data: data.appealsSummary.map((a, idx) => ({
            name: a.status.replace(/_/g, ' '),
            value: a.count,
            itemStyle: { color: EXEC_COLORS[idx % EXEC_COLORS.length] },
          })),
        },
      ],
    }),
    [data.appealsSummary],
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
        color: '#163B65',
      },
      {
        label: 'Question Paper Approval Progress',
        value: Math.min(100, (approvedPapers / totalPapers) * 100),
        detail: `${approvedPapers} / ${totalPapers} papers`,
        color: '#2563EB',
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
  }, [data]);

  const renderLayoutActions = (id: string, index: number, total: number) => {
    const isFull = widths[id] === 'full';
    return (
      <div className="mr-1 flex items-center gap-0.5 border-r border-[#E7ECF2] pr-1.5">
        <button
          type="button"
          onClick={() => moveWidget(id, 'up')}
          disabled={index === 0}
          title="Move widget up"
          aria-label="Move widget up"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#718096] hover:bg-[#F5F7FA] hover:text-[#172B4D] disabled:opacity-30"
        >
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => moveWidget(id, 'down')}
          disabled={index === total - 1}
          title="Move widget down"
          aria-label="Move widget down"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#718096] hover:bg-[#F5F7FA] hover:text-[#172B4D] disabled:opacity-30"
        >
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => toggleWidth(id)}
          title={isFull ? 'Switch to half width' : 'Switch to full width'}
          aria-label={isFull ? 'Switch to half width' : 'Switch to full width'}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#718096] hover:bg-[#F5F7FA] hover:text-[#172B4D]"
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
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" />
                      <XAxis dataKey="semester" tick={{ fontSize: 11, fill: '#718096' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="records" name="Registrations / Records" fill="#163B65" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="exams" name="Examinations" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : trendChartType === 'line' ? (
                    <LineChart data={data.semesterTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" />
                      <XAxis dataKey="semester" tick={{ fontSize: 11, fill: '#718096' }} />
                      <YAxis yAxisId="left" domain={[0, 4]} tick={{ fontSize: 11, fill: '#718096' }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#718096' }} />
                      <Tooltip />
                      <Legend />
                      <Line yAxisId="left" type="monotone" dataKey="avgGpa" name="Avg GPA" stroke="#163B65" strokeWidth={2} dot={{ r: 3 }} />
                      <Line yAxisId="right" type="monotone" dataKey="exams" name="Examinations" stroke="#2563EB" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  ) : (
                    <AreaChart data={data.semesterTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" />
                      <XAxis dataKey="semester" tick={{ fontSize: 11, fill: '#718096' }} />
                      <YAxis yAxisId="left" domain={[0, 4]} tick={{ fontSize: 11, fill: '#718096' }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#718096' }} />
                      <Tooltip />
                      <Legend />
                      <Area yAxisId="left" type="monotone" dataKey="avgGpa" name="Avg GPA" stroke="#163B65" fill="#163B65" fillOpacity={0.14} />
                      <Area yAxisId="right" type="monotone" dataKey="exams" name="Examinations" stroke="#2563EB" fill="#2563EB" fillOpacity={0.14} />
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
                theme={theme}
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" />
                    <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#718096' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#718096' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="passRate" name="Pass %" fill="#163B65" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="attendanceRate" name="Attendance %" fill="#16A36A" radius={[4, 4, 0, 0]} />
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
                theme={theme}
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" />
                    <XAxis dataKey="semester" tick={{ fontSize: 11, fill: '#718096' }} />
                    <YAxis domain={[0, 4]} tick={{ fontSize: 11, fill: '#718096' }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="avgGpa"
                      name="Average GPA"
                      stroke="#163B65"
                      fill="#2563EB"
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" />
                    <XAxis dataKey="departmentName" tick={{ fontSize: 10, fill: '#718096' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#718096' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="avgMark" name="Avg Mark" fill="#2563EB" radius={[4, 4, 0, 0]} />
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
                      <span className="font-medium text-[#172B4D]">
                        {item.label}
                      </span>
                      <span className="tabular-nums text-[#718096]">
                        {item.detail} ({item.value.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5F7FA]">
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
                theme={theme}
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7ECF2" />
                    <XAxis dataKey="hallName" tick={{ fontSize: 10, fill: '#718096' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#718096' }} />
                    <Tooltip />
                    <Bar
                      dataKey="utilizationPercent"
                      name="Utilization %"
                      fill="#163B65"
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
