import * as React from 'react';
import {
  Award,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileWarning,
  GraduationCap,
  Percent,
  Scale,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { formatCount } from '@/lib/utils';
import type {
  DashboardAnalyticsResponse,
  DrillDownMetric,
} from '../types/analytics.types';
import { KPICard, type KPICardProps } from './KPICard';

interface KPIGridProps {
  data: DashboardAnalyticsResponse;
  onDrillDown: (metric: DrillDownMetric, label: string) => void;
  showAll?: boolean;
}

export function KPIGrid({ data, onDrillDown, showAll = false }: KPIGridProps) {
  const { kpis, semesterTrends, activeRole } = data;
  const gpaSpark = semesterTrends.map((s) => s.avgGpa);
  const examSpark = semesterTrends.map((s) => s.exams);

  const cards: Array<KPICardProps & { id: string; roles?: string[] }> = [
    {
      id: 'totalStudents',
      title: 'Total Students',
      value: formatCount(kpis.totalStudents),
      subtitle: 'Active student records',
      icon: <Users className="h-4 w-4" />,
      status: kpis.totalStudents > 0 ? 'healthy' : 'neutral',
      dataTag: 'Actual',
      tooltip: 'Count of non-deleted student records matching active filters.',
      onDrillDown: () => onDrillDown('students', 'Total Students'),
    },
    {
      id: 'registeredStudents',
      title: 'Registered Students',
      value: formatCount(kpis.registeredStudents),
      subtitle: `${kpis.totalStudents > 0 ? ((kpis.registeredStudents / kpis.totalStudents) * 100).toFixed(1) : '0.0'}% of cohort`,
      icon: <UserCheck className="h-4 w-4" />,
      progress:
        kpis.totalStudents > 0
          ? (kpis.registeredStudents / kpis.totalStudents) * 100
          : 0,
      target: { value: kpis.totalStudents, label: `${kpis.totalStudents}` },
      status: 'healthy',
      dataTag: 'Actual',
      tooltip: 'Distinct students with non-cancelled exam registrations.',
      onDrillDown: () => onDrillDown('registrations', 'Registered Students'),
    },
    {
      id: 'eligibleStudents',
      title: 'Eligible Students',
      value: formatCount(kpis.eligibleStudents),
      subtitle: 'Meeting attendance threshold',
      icon: <CheckCircle2 className="h-4 w-4" />,
      status: 'healthy',
      dataTag: 'Calculated',
      tooltip: 'Total students minus rejected/ineligible registrations.',
      onDrillDown: () => onDrillDown('students', 'Eligible Students'),
    },
    {
      id: 'ineligibleStudents',
      title: 'Ineligible Students',
      value: formatCount(kpis.ineligibleStudents),
      subtitle: 'Blocked from examination',
      icon: <UserX className="h-4 w-4" />,
      status: kpis.ineligibleStudents > 0 ? 'warning' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Rejected registrations due to eligibility or attendance rules.',
      onDrillDown: () => onDrillDown('registrations', 'Ineligible Students'),
    },
    {
      id: 'upcomingExams',
      title: 'Upcoming Examinations',
      value: formatCount(kpis.upcomingExams),
      subtitle: 'Scheduled ahead',
      icon: <CalendarCheck className="h-4 w-4" />,
      sparkline: examSpark,
      status: 'neutral',
      dataTag: 'Actual',
      tooltip: 'Scheduled exam sessions with start time in the future.',
      onDrillDown: () => onDrillDown('exams', 'Upcoming Examinations'),
    },
    {
      id: 'completedExams',
      title: 'Completed Examinations',
      value: formatCount(kpis.completedExams),
      subtitle: 'Conducted or past end time',
      icon: <ClipboardCheck className="h-4 w-4" />,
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
      icon: <FileWarning className="h-4 w-4" />,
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
      icon: <FileCheck2 className="h-4 w-4" />,
      status: kpis.papersPendingApproval > 0 ? 'warning' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Question papers in submitted, under_review, or changes_requested.',
      onDrillDown: () => onDrillDown('papers', 'Papers Pending Approval'),
    },
    {
      id: 'pendingGradeSheets',
      title: 'Pending Grade Sheets',
      value: formatCount(kpis.pendingGradeSheets),
      subtitle: 'Draft / submitted / verified',
      icon: <GraduationCap className="h-4 w-4" />,
      status: kpis.pendingGradeSheets > 0 ? 'warning' : 'healthy',
      dataTag: 'Actual',
      tooltip: 'Grade sheets not yet approved or locked by HoE.',
      onDrillDown: () => onDrillDown('grades', 'Pending Grade Sheets'),
    },
    {
      id: 'approvedGrades',
      title: 'Approved Grades',
      value: formatCount(kpis.approvedGrades),
      subtitle: 'Locked grade sheet rows',
      icon: <CheckCircle2 className="h-4 w-4" />,
      status: 'healthy',
      dataTag: 'Actual',
      tooltip: 'Total student grade rows inside approved/locked grade sheets.',
      onDrillDown: () => onDrillDown('grades', 'Approved Grades'),
    },
    {
      id: 'publishedResults',
      title: 'Published Results',
      value: formatCount(kpis.publishedResults),
      subtitle: 'Released to students',
      icon: <Award className="h-4 w-4" />,
      status: 'healthy',
      dataTag: 'Actual',
      tooltip: 'Official published result records.',
      onDrillDown: () => onDrillDown('grades', 'Published Results'),
    },
    {
      id: 'pendingAppeals',
      title: 'Pending Appeals',
      value: formatCount(kpis.pendingAppeals),
      subtitle: 'Open review / decision',
      icon: <ShieldAlert className="h-4 w-4" />,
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
      icon: <TrendingUp className="h-4 w-4" />,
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
      icon: <Scale className="h-4 w-4" />,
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
      icon: <Percent className="h-4 w-4" />,
      progress: kpis.passRate,
      target: { value: 85, label: '85.0%' },
      status: kpis.passRate >= 75 ? 'healthy' : kpis.passRate > 0 ? 'warning' : 'neutral',
      dataTag: 'Calculated',
      tooltip: 'Percentage of published results with passing grade (> 0.00 GP).',
    },
    {
      id: 'attendanceRate',
      title: 'Exam Attendance Rate',
      value: `${kpis.attendanceRate.toFixed(1)}%`,
      subtitle: 'Present at exam halls',
      icon: <UserCheck className="h-4 w-4" />,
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
      title: 'Hall Utilization Rate',
      value: `${kpis.hallUtilizationRate.toFixed(1)}%`,
      subtitle: 'Allocated vs hall capacity',
      icon: <Building2 className="h-4 w-4" />,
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
      ? cards
      : cards.filter((c) =>
          [
            'avgGpa',
            'avgCgpa',
            'upcomingExams',
            'completedExams',
            'publishedResults',
            'pendingAppeals',
            'passRate',
            'attendanceRate',
          ].includes(c.id),
        );

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
      {visibleCards.map(({ id, ...props }) => (
        <KPICard key={id} {...props} />
      ))}
    </div>
  );
}
