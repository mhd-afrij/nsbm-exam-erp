import * as React from 'react';
import type { EChartsOption } from 'echarts';
import {
  ArrowDown,
  ArrowUp,
  Maximize,
  Minimize,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFacultyTheme } from '@/lib/faculty-theme-context';
import type { DashboardAnalyticsResponse } from '../types/analytics.types';
import { ChartCard } from './ChartCard';
import { EChartBox } from './EChartBox';
import type { WidgetLayoutState } from './StandardCharts';

interface AdvancedChartsProps {
  data: DashboardAnalyticsResponse;
  theme?: 'light' | 'dark';
  layoutState?: WidgetLayoutState;
  onMoveWidget?: (id: string, direction: 'up' | 'down') => void;
  onToggleWidgetWidth?: (id: string) => void;
}

const DEFAULT_ADVANCED_ORDER = [
  'heatmap',
  'treemap',
  'waterfall',
  'gauge',
  'radar',
  'sankey',
  'scatter',
  'faculty-ranking',
  'course-matrix',
];

function useLocalAdvancedLayout() {
  const storageKey = 'nsbm_adv_layout_v1';
  const [layout, setLayout] = React.useState<WidgetLayoutState>(() => {
    const defaults: WidgetLayoutState = {
      order: DEFAULT_ADVANCED_ORDER,
      widths: {
        'faculty-ranking': 'full',
        'course-matrix': 'full',
      },
    };
    if (typeof window === 'undefined') return defaults;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as WidgetLayoutState;
        const mergedOrder = [
          ...parsed.order.filter((id) => DEFAULT_ADVANCED_ORDER.includes(id)),
          ...DEFAULT_ADVANCED_ORDER.filter((id) => !parsed.order.includes(id)),
        ];
        return {
          order: mergedOrder,
          widths: { ...defaults.widths, ...(parsed.widths ?? {}) },
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return defaults;
  });

  const persist = React.useCallback((next: WidgetLayoutState) => {
    setLayout(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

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

export function AdvancedChartsGrid({
  data,
  theme,
  layoutState: externalLayout,
  onMoveWidget: externalMove,
  onToggleWidgetWidth: externalToggleWidth,
}: AdvancedChartsProps) {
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
  const textColor = isDark ? '#F1F5F9' : '#172B4D';
  const borderColor = isDark ? '#0F172A' : '#FFFFFF';

  const echartsTooltipStyle = React.useMemo(
    () => ({
      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
      borderColor: isDark ? '#334155' : '#E7ECF2',
      textStyle: { color: isDark ? '#F1F5F9' : '#172B4D', fontSize: 12 },
    }),
    [isDark],
  );

  const local = useLocalAdvancedLayout();
  const order = externalLayout
    ? [
        ...externalLayout.order.filter((id) => DEFAULT_ADVANCED_ORDER.includes(id)),
        ...DEFAULT_ADVANCED_ORDER.filter((id) => !externalLayout.order.includes(id)),
      ]
    : local.layout.order;
  const widths = externalLayout?.widths ?? local.layout.widths;
  const moveWidget = externalMove ?? local.moveWidget;
  const toggleWidth = externalToggleWidth ?? local.toggleWidth;

  // 1. Heatmap (Hall Capacity & Utilization)
  const heatmapOption = React.useMemo<EChartsOption>(() => {
    const halls = data.hallUtilization.slice(0, 8);
    const metrics = ['Capacity', 'Allocated', 'Util %'];
    const points: Array<[number, number, number]> = [];
    halls.forEach((h, y) => {
      points.push([0, y, h.capacity]);
      points.push([1, y, h.allocated]);
      points.push([2, y, h.utilizationPercent]);
    });
    return {
      tooltip: { position: 'top', ...echartsTooltipStyle },
      grid: { left: 96, right: 24, top: 16, bottom: 32 },
      xAxis: { type: 'category', data: metrics, axisLabel: { color: axisLabelColor, fontSize: 11 } },
      yAxis: {
        type: 'category',
        data: halls.map((h) => h.hallName),
        axisLabel: { color: axisLabelColor, fontSize: 10 },
      },
      visualMap: {
        min: 0,
        max: Math.max(100, ...halls.map((h) => h.capacity)),
        calculable: false,
        show: false,
        inRange: { color: [facultyTheme.light, facultyTheme.secondary, facultyTheme.primary] },
      },
      series: [
        {
          type: 'heatmap',
          data: points,
          label: { show: true, fontSize: 10 },
        },
      ],
    };
  }, [data.hallUtilization, facultyTheme.light, facultyTheme.secondary, facultyTheme.primary, axisLabelColor, echartsTooltipStyle]);

  // 2. Treemap (Department Graded Volume)
  const treemapOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { formatter: '{b}: {c} graded rows', ...echartsTooltipStyle },
      color: chartColors,
      series: [
        {
          type: 'treemap',
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          itemStyle: { borderColor, borderWidth: 2 },
          data: data.departmentPerformance.map((d) => ({
            name: d.departmentName,
            value: Math.max(1, d.rowsCount),
          })),
        },
      ],
    }),
    [data.departmentPerformance, chartColors, borderColor, echartsTooltipStyle],
  );

  // 3. Waterfall (Question Paper Pipeline)
  const waterfallOption = React.useMemo<EChartsOption>(() => {
    const stages = data.paperPipeline;
    const values = stages.map((s) => s.count);
    let running = 0;
    const base = values.map((v) => {
      const prev = running;
      running += v;
      return prev;
    });
    return {
      tooltip: { trigger: 'axis', ...echartsTooltipStyle },
      grid: { left: 40, right: 20, top: 20, bottom: 44 },
      xAxis: {
        type: 'category',
        data: stages.map((s) => s.status.replace(/_/g, ' ')),
        axisLabel: { rotate: 18, fontSize: 11, color: axisLabelColor },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: axisLabelColor, fontSize: 11 },
        splitLine: { lineStyle: { color: gridStroke } },
      },
      series: [
        {
          type: 'bar',
          stack: 'total',
          itemStyle: { borderColor: 'transparent', color: 'transparent' },
          data: base,
        },
        {
          name: 'Papers',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: facultyTheme.primary, borderRadius: [4, 4, 0, 0] },
          data: values,
        },
      ],
    };
  }, [data.paperPipeline, facultyTheme.primary, axisLabelColor, gridStroke, echartsTooltipStyle]);

  // 4. Gauge (University Pass Rate)
  const gaugeOption = React.useMemo<EChartsOption>(
    () => ({
      series: [
        {
          type: 'gauge',
          startAngle: 200,
          endAngle: -20,
          min: 0,
          max: 100,
          progress: { show: true, width: 14, itemStyle: { color: '#16A36A' } },
          axisLine: { lineStyle: { width: 14, color: [[1, gridStroke]] } },
          axisTick: { show: false },
          splitLine: { length: 8, lineStyle: { width: 2, color: isDark ? '#475569' : '#CBD5E1' } },
          axisLabel: { distance: 18, fontSize: 10, color: axisLabelColor },
          detail: {
            valueAnimation: false,
            formatter: '{value}%',
            fontSize: 22,
            color: textColor,
            offsetCenter: [0, '35%'],
          },
          data: [{ value: data.kpis.passRate, name: 'Pass Rate' }],
        },
      ],
    }),
    [data.kpis.passRate, gridStroke, isDark, axisLabelColor, textColor],
  );

  // 5. Radar (Multi-Metric Faculty Comparison)
  const radarOption = React.useMemo<EChartsOption>(() => {
    const facs = data.facultyPerformance.slice(0, 6);
    return {
      tooltip: { ...echartsTooltipStyle },
      legend: { bottom: 0, type: 'scroll', textStyle: { color: axisLabelColor, fontSize: 11 } },
      radar: {
        radius: '60%',
        center: ['50%', '44%'],
        axisName: { color: axisLabelColor },
        splitLine: { lineStyle: { color: gridStroke } },
        splitArea: {
          areaStyle: {
            color: isDark
              ? ['rgba(30,41,59,0.4)', 'rgba(15,23,42,0.4)']
              : ['rgba(248,250,252,0.8)', 'rgba(255,255,255,0.8)'],
          },
        },
        indicator: [
          { name: 'Pass Rate %', max: 100 },
          { name: 'Attendance %', max: 100 },
          { name: 'Avg GPA (x25)', max: 100 },
          { name: 'Results Vol', max: Math.max(10, ...facs.map((f) => f.resultsCount)) },
        ],
      },
      series: [
        {
          type: 'radar',
          data: facs.map((f, idx) => ({
            name: f.code || f.facultyName,
            value: [
              f.passRate,
              f.attendanceRate,
              Number((f.avgGpa * 25).toFixed(1)),
              f.resultsCount,
            ],
            itemStyle: { color: chartColors[idx % chartColors.length] },
          })),
        },
      ],
    };
  }, [data.facultyPerformance, chartColors, axisLabelColor, gridStroke, isDark, echartsTooltipStyle]);

  // 6. Sankey (Registration -> Grade -> Result flow)
  const sankeyOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', ...echartsTooltipStyle },
      color: chartColors,
      series: [
        {
          type: 'sankey',
          emphasis: { focus: 'adjacency' },
          label: { color: textColor, fontSize: 11 },
          data: [
            { name: 'Total Students' },
            { name: 'Eligible' },
            { name: 'Ineligible' },
            { name: 'Registered' },
            { name: 'Published Results' },
            { name: 'Open Appeals' },
          ],
          links: [
            {
              source: 'Total Students',
              target: 'Eligible',
              value: Math.max(1, data.kpis.eligibleStudents),
            },
            {
              source: 'Total Students',
              target: 'Ineligible',
              value: Math.max(0, data.kpis.ineligibleStudents),
            },
            {
              source: 'Eligible',
              target: 'Registered',
              value: Math.max(1, data.kpis.registeredStudents),
            },
            {
              source: 'Registered',
              target: 'Published Results',
              value: Math.max(1, data.kpis.publishedResults),
            },
            {
              source: 'Published Results',
              target: 'Open Appeals',
              value: Math.max(0, data.kpis.pendingAppeals),
            },
          ],
        },
      ],
    }),
    [data.kpis, chartColors, textColor, echartsTooltipStyle],
  );

  // 7. Scatter (Attendance vs Marks)
  const scatterOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'item',
        ...echartsTooltipStyle,
        formatter: (p: unknown) => {
          const item = p as { data?: [number, number, number, string] };
          const d = item.data;
          if (!d) return '';
          return `${d[3]}<br/>Attendance: ${d[0]}%<br/>Avg Mark: ${d[1]}<br/>Students: ${d[2]}`;
        },
      },
      grid: { left: 48, right: 24, top: 24, bottom: 40 },
      xAxis: {
        name: 'Attendance %',
        nameTextStyle: { color: axisLabelColor },
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: axisLabelColor, fontSize: 11 },
        splitLine: { lineStyle: { color: gridStroke } },
      },
      yAxis: {
        name: 'Avg Mark',
        nameTextStyle: { color: axisLabelColor },
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: axisLabelColor, fontSize: 11 },
        splitLine: { lineStyle: { color: gridStroke } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => Math.max(10, Math.min(34, (val[2] || 1) * 1.4)),
          data: data.attendanceVsMarks.map((c) => [
            c.attendanceRate,
            c.avgMark,
            c.students,
            c.courseCode,
          ]),
          itemStyle: { color: facultyTheme.secondary, opacity: 0.8 },
        },
      ],
    }),
    [data.attendanceVsMarks, facultyTheme.secondary, axisLabelColor, gridStroke, echartsTooltipStyle],
  );

  const renderLayoutActions = (id: string, index: number, total: number) => {
    const isFull = widths[id] === 'full';
    return (
      <div className="mr-1 flex items-center gap-0.5 border-r border-[#E7ECF2] pr-1.5 dark:border-slate-700">
        <button
          type="button"
          onClick={() => moveWidget(id, 'up')}
          disabled={index === 0}
          title="Move widget up"
          aria-label="Move widget up"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#718096] hover:bg-[#F5F7FA] hover:text-[#172B4D] disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => moveWidget(id, 'down')}
          disabled={index === total - 1}
          title="Move widget down"
          aria-label="Move widget down"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#718096] hover:bg-[#F5F7FA] hover:text-[#172B4D] disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => toggleWidth(id)}
          title={isFull ? 'Switch to half width' : 'Switch to full width'}
          aria-label={isFull ? 'Switch to half width' : 'Switch to full width'}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#718096] hover:bg-[#F5F7FA] hover:text-[#172B4D] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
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
      case 'heatmap':
        return (
          <ChartCard
            title="Hall Capacity Heatmap"
            subtitle="Capacity, allocated seats, and utilization %"
            infoTooltip="Visualizes seat capacity versus allocated seats across examination halls."
            isEmpty={data.hallUtilization.length === 0}
            tableRows={data.hallUtilization}
            exportFilename="hall-heatmap"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox option={heatmapOption} height={isFullscreen ? 440 : 260} theme={effectiveMode} />
            )}
          </ChartCard>
        );

      case 'treemap':
        return (
          <ChartCard
            title="Department Volume Treemap"
            subtitle="Proportional graded volume by department"
            infoTooltip="Area size represents the total graded result rows per department."
            isEmpty={data.departmentPerformance.length === 0}
            tableRows={data.departmentPerformance}
            exportFilename="department-treemap"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox option={treemapOption} height={isFullscreen ? 440 : 260} theme={effectiveMode} />
            )}
          </ChartCard>
        );

      case 'waterfall':
        return (
          <ChartCard
            title="Question Paper Pipeline Waterfall"
            subtitle="Cumulative papers across moderation & approval stages"
            infoTooltip="Cumulative count of question papers through draft, review, and approval stages."
            isEmpty={data.paperPipeline.every((p) => p.count === 0)}
            tableRows={data.paperPipeline}
            exportFilename="paper-pipeline-waterfall"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox option={waterfallOption} height={isFullscreen ? 440 : 260} theme={effectiveMode} />
            )}
          </ChartCard>
        );

      case 'gauge':
        return (
          <ChartCard
            title="University Pass Rate Gauge"
            subtitle="Published result pass ratio"
            infoTooltip="Overall pass percentage across all published examination results."
            tableRows={[{ passRate: data.kpis.passRate, publishedResults: data.kpis.publishedResults }]}
            exportFilename="pass-rate-gauge"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox option={gaugeOption} height={isFullscreen ? 440 : 260} theme={effectiveMode} />
            )}
          </ChartCard>
        );

      case 'radar':
        return (
          <ChartCard
            title="Multi-Metric Faculty Radar"
            subtitle="Normalized pass rate, attendance, GPA, and volume"
            infoTooltip="Multi-dimensional comparison of up to 6 faculties."
            isEmpty={data.facultyPerformance.length === 0}
            tableRows={data.facultyPerformance}
            exportFilename="faculty-radar"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox option={radarOption} height={isFullscreen ? 440 : 260} theme={effectiveMode} />
            )}
          </ChartCard>
        );

      case 'sankey':
        return (
          <ChartCard
            title="Sankey Lifecycle Flow"
            subtitle="Students -> Eligibility -> Registration -> Results -> Appeals"
            infoTooltip="End-to-end cohort flow from total students to published results and appeals."
            tableRows={[
              {
                totalStudents: data.kpis.totalStudents,
                eligible: data.kpis.eligibleStudents,
                registered: data.kpis.registeredStudents,
                publishedResults: data.kpis.publishedResults,
                pendingAppeals: data.kpis.pendingAppeals,
              },
            ]}
            exportFilename="lifecycle-sankey"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox option={sankeyOption} height={isFullscreen ? 440 : 260} theme={effectiveMode} />
            )}
          </ChartCard>
        );

      case 'scatter':
        return (
          <ChartCard
            title="Attendance vs Academic Marks"
            subtitle="Course correlation view (bubble size = student count)"
            infoTooltip="Correlation between course attendance rate and average examination mark."
            isEmpty={data.attendanceVsMarks.length === 0}
            tableRows={data.attendanceVsMarks}
            exportFilename="attendance-vs-marks"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <EChartBox option={scatterOption} height={isFullscreen ? 440 : 260} theme={effectiveMode} />
            )}
          </ChartCard>
        );

      case 'faculty-ranking':
        return (
          <ChartCard
            title="Faculty Ranking Matrix"
            subtitle="Sorted by pass rate and average GPA"
            infoTooltip="Executive league table ranking faculties by pass rate and GPA."
            isEmpty={data.facultyPerformance.length === 0}
            tableRows={data.facultyPerformance}
            exportFilename="faculty-ranking-matrix"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <div className={cn('overflow-auto', isFullscreen ? 'max-h-[440px]' : 'max-h-[260px]')}>
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 border-b border-[#E7ECF2] bg-[#F5F7FA] text-[#718096] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Rank</th>
                      <th className="px-3 py-2 font-semibold">Faculty</th>
                      <th className="px-3 py-2 text-right font-semibold">Results</th>
                      <th className="px-3 py-2 text-right font-semibold">Avg GPA</th>
                      <th className="px-3 py-2 text-right font-semibold">Pass Rate</th>
                      <th className="px-3 py-2 text-right font-semibold">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7ECF2] dark:divide-slate-800">
                    {[...data.facultyPerformance]
                      .sort((a, b) => b.passRate - a.passRate || b.avgGpa - a.avgGpa)
                      .map((row, idx) => (
                        <tr key={row.facultyId} className="hover:bg-[#F5F7FA]/70 dark:hover:bg-slate-800/50">
                          <td className="px-3 py-2 font-semibold tabular-nums text-[var(--faculty-primary,#163B65)] dark:text-slate-200">
                            #{idx + 1}
                          </td>
                          <td className="px-3 py-2 font-medium text-[#172B4D] dark:text-slate-100">
                            {row.facultyName}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#172B4D] dark:text-slate-200">
                            {row.resultsCount}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#172B4D] dark:text-slate-200">
                            {row.avgGpa.toFixed(2)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#16A36A]">
                            {row.passRate.toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#718096] dark:text-slate-400">
                            {row.attendanceRate.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </ChartCard>
        );

      case 'course-matrix':
        return (
          <ChartCard
            title="Course Performance Matrix"
            subtitle="Course-level attendance, average marks, and pass rate"
            infoTooltip="Detailed breakdown of individual courses by student cohort size, attendance, average mark, and pass rate."
            isEmpty={data.attendanceVsMarks.length === 0}
            tableRows={data.attendanceVsMarks}
            exportFilename="course-performance-matrix"
            headerActions={actions}
          >
            {({ isFullscreen }) => (
              <div className={cn('overflow-auto', isFullscreen ? 'max-h-[440px]' : 'max-h-[260px]')}>
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 border-b border-[#E7ECF2] bg-[#F5F7FA] text-[#718096] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Course</th>
                      <th className="px-3 py-2 text-right font-semibold">Students</th>
                      <th className="px-3 py-2 text-right font-semibold">Attendance</th>
                      <th className="px-3 py-2 text-right font-semibold">Avg Mark</th>
                      <th className="px-3 py-2 text-right font-semibold">Pass Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7ECF2] dark:divide-slate-800">
                    {[...data.attendanceVsMarks]
                      .sort((a, b) => b.passRate - a.passRate)
                      .map((course) => (
                        <tr key={course.courseCode} className="hover:bg-[#F5F7FA]/70 dark:hover:bg-slate-800/50">
                          <td className="px-3 py-2 font-medium text-[#172B4D] dark:text-slate-100">
                            {course.courseCode}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#172B4D] dark:text-slate-200">
                            {course.students}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#718096] dark:text-slate-400">
                            {course.attendanceRate.toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#172B4D] dark:text-slate-200">
                            {course.avgMark.toFixed(1)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums text-[var(--faculty-primary,#163B65)] dark:text-slate-200">
                            {course.passRate.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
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
