import * as React from 'react';
import {
  Award,
  CalendarCheck,
  CheckCircle2,
  GraduationCap,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatCount } from '@/lib/utils';
import type {
  DashboardAnalyticsResponse,
  DrillDownMetric,
} from '../types/analytics.types';
import { KPICard, type KPICardProps } from './KPICard';

export interface KPISectionProps {
  data: DashboardAnalyticsResponse;
  onDrillDown: (metric: DrillDownMetric, label: string) => void;
  showAll?: boolean;
}

export function KPISection({ data, onDrillDown, showAll = false }: KPISectionProps) {
  const { kpis, semesterTrends, activeRole } = data;
  const examSpark = semesterTrends.map((s) => s.exams);
  const regRate =
    kpis.totalStudents > 0
      ? (kpis.registeredStudents / kpis.totalStudents) * 100
      : 0;

  const primaryCards: Array<KPICardProps & { id: string }> = [
    {
      id: 'totalStudents',
      title: 'Total Students',
      value: formatCount(kpis.totalStudents),
      subtitle: 'Active cohort records',
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
      status: kpis.totalStudents > 0 ? 'healthy' : 'neutral',
      dataTag: 'Actual',
      tooltip: 'Count of non-deleted student records matching active filters.',
      onDrillDown: () => onDrillDown('students', 'Total Students'),
    },
    {
      id: 'registeredStudents',
      title: 'Registered Students',
      value: formatCount(kpis.registeredStudents),
      subtitle: `${regRate.toFixed(1)}% of cohort`,
      icon: <UserCheck className="h-4 w-4" aria-hidden="true" />,
      progress: regRate,
      target: { value: kpis.totalStudents, label: formatCount(kpis.totalStudents) },
      status: 'healthy',
      dataTag: 'Actual',
      tooltip: 'Distinct students with non-cancelled exam registrations.',
      onDrillDown: () => onDrillDown('registrations', 'Registered Students'),
    },
    {
      id: 'eligibleStudents',
      title: 'Eligible Students',
      value: formatCount(kpis.eligibleStudents),
      subtitle: 'Meeting attendance rules',
      icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
      status: 'healthy',
      dataTag: 'Calculated',
      tooltip: 'Total students minus rejected or ineligible registrations.',
      onDrillDown: () => onDrillDown('students', 'Eligible Students'),
    },
    {
      id: 'upcomingExams',
      title: 'Upcoming Examinations',
      value: formatCount(kpis.upcomingExams),
      subtitle: 'Scheduled ahead',
      icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
      sparkline: examSpark,
      status: 'neutral',
      dataTag: 'Actual',
      tooltip: 'Scheduled exam sessions with start time in the future.',
      onDrillDown: () => onDrillDown('exams', 'Upcoming Examinations'),
    },
    {
      id: 'pendingGradeSheets',
      title: 'Pending Grade Approvals',
      value: formatCount(kpis.pendingGradeSheets),
      subtitle: 'Draft / submitted / verified',
      icon: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
      status: kpis.pendingGradeSheets > 0 ? 'warning' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Grade sheets not yet approved or locked by Head of Examinations.',
      onDrillDown: () => onDrillDown('grades', 'Pending Grade Approvals'),
    },
    {
      id: 'publishedResults',
      title: 'Published Results',
      value: formatCount(kpis.publishedResults),
      subtitle: 'Released to students',
      icon: <Award className="h-4 w-4" aria-hidden="true" />,
      status: 'healthy',
      dataTag: 'Actual',
      tooltip: 'Official published result records.',
      onDrillDown: () => onDrillDown('grades', 'Published Results'),
    },
  ];

  const visibleCards =
    showAll || activeRole !== 'STUDENT'
      ? primaryCards
      : primaryCards.filter((c) =>
          ['upcomingExams', 'publishedResults'].includes(c.id),
        );

  return (
    <section aria-label="Primary key performance indicators">
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
        {visibleCards.map(({ id, ...props }) => (
          <KPICard key={id} {...props} />
        ))}
      </div>
    </section>
  );
}
