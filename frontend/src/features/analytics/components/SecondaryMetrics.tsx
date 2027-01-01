import * as React from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileCheck2,
  FileWarning,
  Percent,
  Scale,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  UserX,
} from 'lucide-react';
import { formatCount, cn } from '@/lib/utils';
import type {
  DashboardAnalyticsResponse,
  DrillDownMetric,
} from '../types/analytics.types';
import { KPICard, type KPICardProps } from './KPICard';

export interface SecondaryMetricsProps {
  data: DashboardAnalyticsResponse;
  onDrillDown: (metric: DrillDownMetric, label: string) => void;
  defaultExpanded?: boolean;
  showAll?: boolean;
}

export function SecondaryMetrics({
  data,
  onDrillDown,
  defaultExpanded = false,
  showAll = false,
}: SecondaryMetricsProps) {
  const [expanded, setExpanded] = React.useState(defaultExpanded);
  const { kpis, semesterTrends, activeRole } = data;
  const gpaSpark = semesterTrends.map((s) => s.avgGpa);

  const secondaryCards: Array<KPICardProps & { id: string }> = [
    {
      id: 'ineligibleStudents',
      title: 'Ineligible Students',
      value: formatCount(kpis.ineligibleStudents),
      subtitle: 'Blocked from examination',
      icon: <UserX className="h-4 w-4" aria-hidden="true" />,
      status: kpis.ineligibleStudents > 0 ? 'warning' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Rejected registrations due to eligibility or attendance rules.',
      onDrillDown: () => onDrillDown('registrations', 'Ineligible Students'),
    },
    {
      id: 'completedExams',
      title: 'Completed Examinations',
      value: formatCount(kpis.completedExams),
      subtitle: 'Conducted or past end time',
      icon: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
      status: 'healthy',
      dataTag: 'Actual',
      tooltip: 'Examinations marked completed or past scheduled end time.',
      onDrillDown: () => onDrillDown('exams', 'Completed Examinations'),
    },
    {
      id: 'pendingRegistrations',
      title: 'Pending Registrations',
      value: formatCount(kpis.pendingRegistrations),
      subtitle: 'Awaiting officer approval',
      icon: <FileWarning className="h-4 w-4" aria-hidden="true" />,
      status: kpis.pendingRegistrations > 0 ? 'warning' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Exam registrations in pending status awaiting approval.',
      onDrillDown: () => onDrillDown('registrations', 'Pending Registrations'),
    },
    {
      id: 'papersPendingApproval',
      title: 'Papers Pending Approval',
      value: formatCount(kpis.papersPendingApproval),
      subtitle: 'In review / changes requested',
      icon: <FileCheck2 className="h-4 w-4" aria-hidden="true" />,
      status: kpis.papersPendingApproval > 0 ? 'warning' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Question papers in submitted, under_review, or changes_requested.',
      onDrillDown: () => onDrillDown('papers', 'Papers Pending Approval'),
    },
    {
      id: 'approvedGrades',
      title: 'Approved Grades',
      value: formatCount(kpis.approvedGrades),
      subtitle: 'Locked grade sheet rows',
      icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
      status: 'healthy',
      dataTag: 'Actual',
      tooltip: 'Total student grade rows inside approved or locked grade sheets.',
      onDrillDown: () => onDrillDown('grades', 'Approved Grades'),
    },
    {
      id: 'pendingAppeals',
      title: 'Pending Appeals',
      value: formatCount(kpis.pendingAppeals),
      subtitle: 'Open review / decision',
      icon: <ShieldAlert className="h-4 w-4" aria-hidden="true" />,
      status: kpis.pendingAppeals > 0 ? 'critical' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Result appeals in submitted, under_review, or info_requested.',
      onDrillDown: () => onDrillDown('appeals', 'Pending Appeals'),
    },
    {
      id: 'avgGpa',
      title: 'Average GPA',
      value: kpis.avgGpa.toFixed(2),
      subtitle: 'Scale 0.00 – 4.00',
      icon: <TrendingUp className="h-4 w-4" aria-hidden="true" />,
      sparkline: gpaSpark,
      progress: (kpis.avgGpa / 4) * 100,
      target: { value: 4, label: '4.00' },
      status: kpis.avgGpa >= 2.5 ? 'healthy' : kpis.avgGpa > 0 ? 'warning' : 'neutral',
      dataTag: 'Calculated',
      tooltip: 'Mean semester GPA across calculated student GPA records.',
    },
    {
      id: 'avgCgpa',
      title: 'Average CGPA',
      value: kpis.avgCgpa.toFixed(2),
      subtitle: 'Cumulative standing',
      icon: <Scale className="h-4 w-4" aria-hidden="true" />,
      progress: (kpis.avgCgpa / 4) * 100,
      target: { value: 4, label: '4.00' },
      status: kpis.avgCgpa >= 2.5 ? 'healthy' : kpis.avgCgpa > 0 ? 'warning' : 'neutral',
      dataTag: 'Calculated',
      tooltip: 'Mean cumulative GPA across calculated student GPA records.',
    },
    {
      id: 'passRate',
      title: 'Pass Rate',
      value: `${kpis.passRate.toFixed(1)}%`,
      subtitle: 'Published results >= D',
      icon: <Percent className="h-4 w-4" aria-hidden="true" />,
      progress: kpis.passRate,
      target: { value: 85, label: '85.0%' },
      status: kpis.passRate >= 75 ? 'healthy' : kpis.passRate > 0 ? 'warning' : 'neutral',
      dataTag: 'Calculated',
      tooltip: 'Percentage of published results with passing grade (> 0.00 GP).',
    },
    {
      id: 'attendanceRate',
      title: 'Examination Attendance',
      value: `${kpis.attendanceRate.toFixed(1)}%`,
      subtitle: 'Present at exam halls',
      icon: <UserCheck className="h-4 w-4" aria-hidden="true" />,
      progress: kpis.attendanceRate,
      target: { value: 90, label: '90.0%' },
      status:
        kpis.attendanceRate >= 80
          ? 'healthy'
          : kpis.attendanceRate > 0
            ? 'warning'
            : 'neutral',
      dataTag: 'Calculated',
      tooltip: 'Percentage of recorded exam attendance entries marked present.',
    },
    {
      id: 'hallUtilizationRate',
      title: 'Hall Utilization',
      value: `${kpis.hallUtilizationRate.toFixed(1)}%`,
      subtitle: 'Allocated vs hall capacity',
      icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
      progress: kpis.hallUtilizationRate,
      target: { value: 80, label: '80.0%' },
      status: 'neutral',
      dataTag: 'Calculated',
      tooltip: 'Allocated hall seats divided by total active exam hall capacity.',
      onDrillDown: () => onDrillDown('halls', 'Hall Utilization'),
    },
  ];

  const visibleCards =
    showAll || activeRole !== 'STUDENT'
      ? secondaryCards
      : secondaryCards.filter((c) =>
          [
            'avgGpa',
            'avgCgpa',
            'completedExams',
            'pendingAppeals',
            'passRate',
            'attendanceRate',
          ].includes(c.id),
        );

  return (
    <section
      aria-label="Secondary operational and academic metrics"
      className="rounded-xl border border-[#E7ECF2] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,43,77,0.04)]"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-[#F5F7FA]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-[13px] font-semibold text-[#172B4D]">
            Secondary Metrics
          </span>
          <span className="rounded-full bg-[#F5F7FA] px-2 py-0.5 text-[11px] font-medium text-[#718096]">
            {visibleCards.length} metrics
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#718096]">
          <span className="hidden sm:inline tabular-nums">
            Pass Rate:{' '}
            <strong className="font-semibold text-[#172B4D]">
              {kpis.passRate.toFixed(1)}%
            </strong>
          </span>
          <span className="hidden md:inline tabular-nums">
            Avg GPA:{' '}
            <strong className="font-semibold text-[#172B4D]">
              {kpis.avgGpa.toFixed(2)}
            </strong>
          </span>
          <span className="hidden lg:inline tabular-nums">
            Pending Appeals:{' '}
            <strong className="font-semibold text-[#172B4D]">
              {formatCount(kpis.pendingAppeals)}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-[#163B65]">
            <span>{expanded ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform',
                expanded && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-[#E7ECF2] bg-[#F5F7FA]/50 p-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {visibleCards.map(({ id, ...props }) => (
              <KPICard key={id} compact {...props} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
