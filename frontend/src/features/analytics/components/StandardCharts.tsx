import * as React from 'react';
import type { EChartsOption } from 'echarts';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardAnalyticsResponse } from '../types/analytics.types';
import { ChartCard } from './ChartCard';
import { EChartBox } from './EChartBox';

interface ChartSectionProps {
  data: DashboardAnalyticsResponse;
  theme: 'light' | 'dark';
  onCrossFilter?: (key: 'gradeCategory' | 'facultyId', value: string) => void;
}

const COLORS = ['#1B5FA8', '#7CC242', '#0891B2', '#D97706', '#6D28D9', '#DC2626'];

export function StandardChartsGrid({
  data,
  theme,
  onCrossFilter,
}: ChartSectionProps) {
  const gradeBarOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 24, bottom: 32 },
      xAxis: {
        type: 'category',
        data: data.gradeDistribution.map((g) => g.grade),
      },
      yAxis: { type: 'value' },
      series: [
        {
          name: 'Students',
          type: 'bar',
          data: data.gradeDistribution.map((g) => g.count),
          itemStyle: { color: '#1B5FA8', borderRadius: [4, 4, 0, 0] },
        },
      ],
    }),
    [data.gradeDistribution],
  );

  const donutOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0, type: 'scroll' },
      series: [
        {
          name: 'Appeals',
          type: 'pie',
          radius: ['48%', '72%'],
          center: ['50%', '44%'],
          data: data.appealsSummary.map((a, idx) => ({
            name: a.status.replace(/_/g, ' '),
            value: a.count,
            itemStyle: { color: COLORS[idx % COLORS.length] },
          })),
        },
      ],
    }),
    [data.appealsSummary],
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
          label: { show: true, position: 'inside' },
          data: data.registrationFunnel.map((item, idx) => ({
            name: item.stage,
            value: item.count,
            itemStyle: { color: COLORS[idx % COLORS.length] },
          })),
        },
      ],
    }),
    [data.registrationFunnel],
  );

  const radarOption = React.useMemo<EChartsOption>(() => {
    const facs = data.facultyPerformance.slice(0, 6);
    return {
      tooltip: {},
      legend: { bottom: 0, type: 'scroll' },
      radar: {
        radius: '60%',
        center: ['50%', '45%'],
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
            itemStyle: { color: COLORS[idx % COLORS.length] },
          })),
        },
      ],
    };
  }, [data.facultyPerformance]);

  const scatterBubbleOption = React.useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'item',
        formatter: (p: unknown) => {
          const item = p as { data?: [number, number, number, string] };
          const d = item.data;
          if (!d) return '';
          return `${d[3]}<br/>Attendance: ${d[0]}%<br/>Avg Mark: ${d[1]}<br/>Students: ${d[2]}`;
        },
      },
      grid: { left: 48, right: 24, top: 24, bottom: 40 },
      xAxis: { name: 'Attendance %', type: 'value', min: 0, max: 100 },
      yAxis: { name: 'Avg Mark', type: 'value', min: 0, max: 100 },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => Math.max(10, Math.min(36, (val[2] || 1) * 1.5)),
          data: data.attendanceVsMarks.map((c) => [
            c.attendanceRate,
            c.avgMark,
            c.students,
            c.courseCode,
          ]),
          itemStyle: { color: '#1B5FA8', opacity: 0.8 },
        },
      ],
    }),
    [data.attendanceVsMarks],
  );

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
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 24, bottom: 44 },
      xAxis: {
        type: 'category',
        data: stages.map((s) => s.status.replace(/_/g, ' ')),
        axisLabel: { rotate: 20, fontSize: 11 },
      },
      yAxis: { type: 'value' },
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
          itemStyle: { color: '#7CC242', borderRadius: [4, 4, 0, 0] },
          data: values,
        },
      ],
    };
  }, [data.paperPipeline]);

  const gaugeOption = React.useMemo<EChartsOption>(
    () => ({
      series: [
        {
          type: 'gauge',
          startAngle: 200,
          endAngle: -20,
          min: 0,
          max: 100,
          progress: { show: true, width: 14, itemStyle: { color: '#1B5FA8' } },
          axisLine: { lineStyle: { width: 14 } },
          axisTick: { show: false },
          splitLine: { length: 8, lineStyle: { width: 2 } },
          axisLabel: { distance: 18, fontSize: 10 },
          detail: {
            valueAnimation: false,
            formatter: '{value}%',
            fontSize: 22,
            offsetCenter: [0, '35%'],
          },
          data: [{ value: data.kpis.passRate, name: 'Pass Rate' }],
        },
      ],
    }),
    [data.kpis.passRate],
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {/* 1. Bar Chart + Cross Filter */}
      <ChartCard
        title="Grade Distribution"
        subtitle="Click a grade bar to cross-filter"
        isEmpty={data.gradeDistribution.length === 0}
        tableRows={data.gradeDistribution}
        exportFilename="grade-distribution"
      >
        {({ isFullscreen }) => (
          <EChartBox
            option={gradeBarOption}
            height={isFullscreen ? 420 : 250}
            theme={theme}
            onChartClick={(p) => {
              if (typeof p.name === 'string') {
                onCrossFilter?.('gradeCategory', p.name);
              }
            }}
          />
        )}
      </ChartCard>

      {/* 2. Line / Area Chart (Recharts) */}
      <ChartCard
        title="Semester GPA & Exam Trend"
        subtitle="Semester-over-semester progression"
        isEmpty={data.semesterTrends.length === 0}
        tableRows={data.semesterTrends}
        exportFilename="semester-trends"
      >
        {({ isFullscreen }) => (
          <div style={{ height: isFullscreen ? 420 : 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.semesterTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="semester" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" domain={[0, 4]} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="avgGpa"
                  name="Avg GPA"
                  stroke="#1B5FA8"
                  fill="#1B5FA8"
                  fillOpacity={0.18}
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="exams"
                  name="Exams"
                  stroke="#7CC242"
                  fill="#7CC242"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      {/* 3. Grouped Bar Chart (Faculty Performance) */}
      <ChartCard
        title="Faculty Performance Comparison"
        subtitle="Pass rate vs attendance rate (%)"
        isEmpty={data.facultyPerformance.length === 0}
        tableRows={data.facultyPerformance}
        exportFilename="faculty-performance"
      >
        {({ isFullscreen }) => (
          <div style={{ height: isFullscreen ? 420 : 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.facultyPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="passRate" name="Pass %" fill="#1B5FA8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="attendanceRate" name="Attendance %" fill="#7CC242" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      {/* 4. Registration Funnel */}
      <ChartCard
        title="Examination Registration Funnel"
        subtitle="Cohort progression from enrollment to attendance"
        isEmpty={data.registrationFunnel.every((r) => r.count === 0)}
        tableRows={data.registrationFunnel}
        exportFilename="registration-funnel"
      >
        {({ isFullscreen }) => (
          <EChartBox option={funnelOption} height={isFullscreen ? 420 : 250} theme={theme} />
        )}
      </ChartCard>

      {/* 5. Donut Chart (Appeals Status) */}
      <ChartCard
        title="Appeals Status Breakdown"
        subtitle={`Avg resolution: ${data.avgResolutionHours.toFixed(1)}h`}
        isEmpty={data.appealsSummary.every((a) => a.count === 0)}
        tableRows={data.appealsSummary}
        exportFilename="appeals-breakdown"
      >
        {({ isFullscreen }) => (
          <EChartBox option={donutOption} height={isFullscreen ? 420 : 250} theme={theme} />
        )}
      </ChartCard>

      {/* 6. Gauge Chart (Pass Rate) */}
      <ChartCard
        title="University Pass Rate Gauge"
        subtitle="Published result pass ratio"
        tableRows={[{ passRate: data.kpis.passRate, publishedResults: data.kpis.publishedResults }]}
        exportFilename="pass-rate-gauge"
      >
        {({ isFullscreen }) => (
          <EChartBox option={gaugeOption} height={isFullscreen ? 420 : 250} theme={theme} />
        )}
      </ChartCard>

      {/* 7. Scatter / Bubble Chart */}
      <ChartCard
        title="Attendance vs Academic Marks"
        subtitle="Correlation view (bubble size = student count)"
        isEmpty={data.attendanceVsMarks.length === 0}
        tableRows={data.attendanceVsMarks}
        exportFilename="attendance-vs-marks"
      >
        {({ isFullscreen }) => (
          <EChartBox option={scatterBubbleOption} height={isFullscreen ? 420 : 250} theme={theme} />
        )}
      </ChartCard>

      {/* 8. Radar Chart */}
      <ChartCard
        title="Multi-Metric Faculty Radar"
        subtitle="Normalized pass, attendance, GPA, and volume"
        isEmpty={data.facultyPerformance.length === 0}
        tableRows={data.facultyPerformance}
        exportFilename="faculty-radar"
      >
        {({ isFullscreen }) => (
          <EChartBox option={radarOption} height={isFullscreen ? 420 : 250} theme={theme} />
        )}
      </ChartCard>

      {/* 9. Waterfall Chart (Paper Pipeline) */}
      <ChartCard
        title="Question Paper Pipeline Waterfall"
        subtitle="Cumulative papers across approval stages"
        isEmpty={data.paperPipeline.every((p) => p.count === 0)}
        tableRows={data.paperPipeline}
        exportFilename="paper-pipeline"
      >
        {({ isFullscreen }) => (
          <EChartBox option={waterfallOption} height={isFullscreen ? 420 : 250} theme={theme} />
        )}
      </ChartCard>
    </div>
  );
}
