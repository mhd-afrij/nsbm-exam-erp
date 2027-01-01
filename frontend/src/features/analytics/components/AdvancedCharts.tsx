import * as React from 'react';
import type { EChartsOption } from 'echarts';
import type { DashboardAnalyticsResponse } from '../types/analytics.types';
import { ChartCard } from './ChartCard';
import { EChartBox } from './EChartBox';

interface AdvancedChartsProps {
  data: DashboardAnalyticsResponse;
  theme: 'light' | 'dark';
}

export function AdvancedChartsGrid({ data, theme }: AdvancedChartsProps) {
  // 1. Treemap (Department Marks Volume)
  const treemapOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { formatter: '{b}: {c} graded rows' },
      series: [
        {
          type: 'treemap',
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          data: data.departmentPerformance.map((d) => ({
            name: d.departmentName,
            value: Math.max(1, d.rowsCount),
          })),
        },
      ],
    }),
    [data.departmentPerformance],
  );

  // 2. Sunburst (Faculty -> Department hierarchy)
  const sunburstOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item' },
      series: [
        {
          type: 'sunburst',
          radius: ['15%', '88%'],
          label: { rotate: 'radial', fontSize: 10 },
          data: data.facultyPerformance.map((f) => ({
            name: f.code || f.facultyName,
            children: data.departmentPerformance
              .filter((d) => d.facultyId === f.facultyId)
              .map((d) => ({
                name: d.departmentName,
                value: Math.max(1, d.rowsCount),
              })),
          })),
        },
      ],
    }),
    [data.facultyPerformance, data.departmentPerformance],
  );

  // 3. Sankey Diagram (Registration -> Grade -> Result flow)
  const sankeyOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item' },
      series: [
        {
          type: 'sankey',
          emphasis: { focus: 'adjacency' },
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
    [data.kpis],
  );

  // 4. Pareto Chart (Grade Distribution + Cumulative %)
  const paretoOption = React.useMemo<EChartsOption>(() => {
    let cum = 0;
    const cumPercentages = data.gradeDistribution.map((g) => {
      cum += g.percentage;
      return Number(Math.min(100, cum).toFixed(1));
    });
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 44, top: 24, bottom: 32 },
      xAxis: { type: 'category', data: data.gradeDistribution.map((g) => g.grade) },
      yAxis: [
        { type: 'value', name: 'Count' },
        { type: 'value', name: 'Cum %', min: 0, max: 100 },
      ],
      series: [
        {
          name: 'Count',
          type: 'bar',
          data: data.gradeDistribution.map((g) => g.count),
          itemStyle: { color: '#1B5FA8' },
        },
        {
          name: 'Cumulative %',
          type: 'line',
          yAxisIndex: 1,
          data: cumPercentages,
          itemStyle: { color: '#7CC242' },
        },
      ],
    };
  }, [data.gradeDistribution]);

  // 5. Heatmap (Hall Utilization by Hall vs Metric)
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
      tooltip: { position: 'top' },
      grid: { left: 96, right: 24, top: 16, bottom: 36 },
      xAxis: { type: 'category', data: metrics },
      yAxis: {
        type: 'category',
        data: halls.map((h) => h.hallName),
        axisLabel: { fontSize: 10 },
      },
      visualMap: {
        min: 0,
        max: Math.max(100, ...halls.map((h) => h.capacity)),
        calculable: false,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        show: false,
      },
      series: [
        {
          type: 'heatmap',
          data: points,
          label: { show: true, fontSize: 10 },
        },
      ],
    };
  }, [data.hallUtilization]);

  // 6. Decomposition Tree (University -> Faculties -> Departments)
  const treeOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', triggerOn: 'mousemove' },
      series: [
        {
          type: 'tree',
          data: [
            {
              name: 'NSBM University',
              children: data.facultyPerformance.map((f) => ({
                name: `${f.code} (${f.passRate}%)`,
                children: data.departmentPerformance
                  .filter((d) => d.facultyId === f.facultyId)
                  .map((d) => ({
                    name: `${d.departmentName} (${d.avgMark})`,
                  })),
              })),
            },
          ],
          top: '6%',
          left: '16%',
          bottom: '6%',
          right: '24%',
          symbolSize: 8,
          label: { position: 'left', verticalAlign: 'middle', align: 'right', fontSize: 11 },
          leaves: { label: { position: 'right', verticalAlign: 'middle', align: 'left' } },
          expandAndCollapse: true,
        },
      ],
    }),
    [data.facultyPerformance, data.departmentPerformance],
  );

  // 7. Box Plot (Course Marks Distribution Summary)
  const boxPlotOption = React.useMemo<EChartsOption>(() => {
    const marks = data.attendanceVsMarks
      .map((c) => c.avgMark)
      .filter((m) => m > 0)
      .sort((a, b) => a - b);
    const min = marks[0] ?? 0;
    const max = marks[marks.length - 1] ?? 0;
    const median = marks[Math.floor(marks.length / 2)] ?? 0;
    const q1 = marks[Math.floor(marks.length * 0.25)] ?? min;
    const q3 = marks[Math.floor(marks.length * 0.75)] ?? max;
    return {
      tooltip: { trigger: 'item' },
      grid: { left: 44, right: 20, top: 24, bottom: 32 },
      xAxis: { type: 'category', data: ['Course Marks'] },
      yAxis: { type: 'value', min: 0, max: 100 },
      series: [
        {
          name: 'Marks Spread',
          type: 'boxplot',
          data: marks.length > 0 ? [[min, q1, median, q3, max]] : [],
        },
      ],
    };
  }, [data.attendanceVsMarks]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <ChartCard
          title="Sankey Lifecycle Flow"
          subtitle="Students -> Eligibility -> Registration -> Results -> Appeals"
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
        >
          {({ isFullscreen }) => (
            <EChartBox option={sankeyOption} height={isFullscreen ? 420 : 250} theme={theme} />
          )}
        </ChartCard>

        <ChartCard
          title="Pareto Grade Analysis"
          subtitle="Frequency bars + cumulative distribution %"
          isEmpty={data.gradeDistribution.length === 0}
          tableRows={data.gradeDistribution}
          exportFilename="grade-pareto"
        >
          {({ isFullscreen }) => (
            <EChartBox option={paretoOption} height={isFullscreen ? 420 : 250} theme={theme} />
          )}
        </ChartCard>

        <ChartCard
          title="Academic Decomposition Tree"
          subtitle="Interactive hierarchy (University -> Faculty -> Department)"
          isEmpty={data.facultyPerformance.length === 0}
          tableRows={data.departmentPerformance}
          exportFilename="decomposition-tree"
        >
          {({ isFullscreen }) => (
            <EChartBox option={treeOption} height={isFullscreen ? 420 : 250} theme={theme} />
          )}
        </ChartCard>

        <ChartCard
          title="Department Treemap"
          subtitle="Graded volume by department"
          isEmpty={data.departmentPerformance.length === 0}
          tableRows={data.departmentPerformance}
          exportFilename="department-treemap"
        >
          {({ isFullscreen }) => (
            <EChartBox option={treemapOption} height={isFullscreen ? 420 : 250} theme={theme} />
          )}
        </ChartCard>

        <ChartCard
          title="Faculty-Department Sunburst"
          subtitle="Hierarchical academic structure"
          isEmpty={data.facultyPerformance.length === 0}
          tableRows={data.facultyPerformance}
          exportFilename="faculty-sunburst"
        >
          {({ isFullscreen }) => (
            <EChartBox option={sunburstOption} height={isFullscreen ? 420 : 250} theme={theme} />
          )}
        </ChartCard>

        <ChartCard
          title="Hall Capacity Heatmap"
          subtitle="Capacity, allocated seats, and utilization %"
          isEmpty={data.hallUtilization.length === 0}
          tableRows={data.hallUtilization}
          exportFilename="hall-heatmap"
        >
          {({ isFullscreen }) => (
            <EChartBox option={heatmapOption} height={isFullscreen ? 420 : 250} theme={theme} />
          )}
        </ChartCard>
      </div>

      {/* Ranking Matrix & Box Plot Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Course Marks Box Plot"
          subtitle="Min, Q1, Median, Q3, Max across courses"
          isEmpty={data.attendanceVsMarks.length === 0}
          tableRows={data.attendanceVsMarks}
          exportFilename="marks-boxplot"
        >
          {({ isFullscreen }) => (
            <EChartBox option={boxPlotOption} height={isFullscreen ? 380 : 240} theme={theme} />
          )}
        </ChartCard>

        <ChartCard
          title="Faculty Ranking Matrix & Pivot Summary"
          subtitle="Sorted by pass rate and average GPA"
          isEmpty={data.facultyPerformance.length === 0}
          tableRows={data.facultyPerformance}
          exportFilename="faculty-ranking-matrix"
          className="lg:col-span-2"
        >
          {() => (
            <div className="overflow-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead className="border-b border-border bg-surface text-ink-secondary dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Rank</th>
                    <th className="px-3 py-2 font-semibold">Faculty</th>
                    <th className="px-3 py-2 font-semibold text-right">Results</th>
                    <th className="px-3 py-2 font-semibold text-right">Avg GPA</th>
                    <th className="px-3 py-2 font-semibold text-right">Pass Rate</th>
                    <th className="px-3 py-2 font-semibold text-right">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border dark:divide-slate-800">
                  {[...data.facultyPerformance]
                    .sort((a, b) => b.passRate - a.passRate || b.avgGpa - a.avgGpa)
                    .map((row, idx) => (
                      <tr key={row.facultyId} className="hover:bg-surface/60 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-semibold tabular-nums">#{idx + 1}</td>
                        <td className="px-3 py-2 font-medium text-ink-primary dark:text-white">
                          {row.facultyName}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{row.resultsCount}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{row.avgGpa.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
                          {row.passRate.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{row.attendanceRate.toFixed(1)}%</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
