import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PERMISSIONS } from '@nsbm/shared';
import { useAuth } from '@/lib/auth-context';
import { RoleGuard } from './RoleGuard';
import { AdminLayout } from '@/layouts/AdminLayout';
import { ExamLayout } from '@/layouts/ExamLayout';
import { LecturerLayout } from '@/layouts/LecturerLayout';
import { StudentLayout } from '@/layouts/StudentLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { UniversityPage } from '@/features/academic/pages/UniversityPage';
import { CoursesPage } from '@/features/academic/pages/CoursesPage';
import { LecturersPage } from '@/features/academic/pages/LecturersPage';
import { UsersPage } from '@/features/users/pages/UsersPage';
import { StudentsPage } from '@/features/students/pages/StudentsPage';
import { HallsPage } from '@/features/examinations/pages/HallsPage';
import { SchedulePage } from '@/features/examinations/pages/SchedulePage';
import { RegistrationPage } from '@/features/examinations/pages/RegistrationPage';
import { PapersPage } from '@/features/papers/pages/PapersPage';
import { ConductPage } from '@/features/conduct/pages/ConductPage';
import { GradingPage } from '@/features/grading/pages/GradingPage';
import { VerificationPage } from '@/features/verification/pages/VerificationPage';
import { ResultsPage } from '@/features/results/pages/ResultsPage';
import { AppealsPage } from '@/features/appeals/pages/AppealsPage';
import { TranscriptsPage } from '@/features/transcripts/pages/TranscriptsPage';
import { NotificationsPage } from '@/features/notifications/pages/NotificationsPage';
import { ReportsPage } from '@/features/reports/pages/ReportsPage';
import { AnalyticsPage } from '@/features/analytics/pages/AnalyticsPage';
import { AuditPage } from '@/features/audit/pages/AuditPage';
import { SettingsPage } from '@/features/settings/pages/SettingsPage';

function HomeRedirect() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
      </div>
    );
  }

  return <Navigate to={user ? '/dashboard' : '/login'} replace />;
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomeRedirect />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: <RoleGuard />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/university', element: <UniversityPage /> },
          { path: '/courses', element: <CoursesPage /> },
          {
            path: '/users',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.AUTH_MANAGE_USERS,
                  PERMISSIONS.USERS_READ,
                  PERMISSIONS.USERS_MANAGE_ROLES,
                ]}
              >
                <UsersPage />
              </RoleGuard>
            ),
          },
          {
            path: '/audit',
            element: (
              <RoleGuard permissions={[PERMISSIONS.AUDIT_VIEW, PERMISSIONS.AUDIT_READ]}>
                <AuditPage />
              </RoleGuard>
            ),
          },
          {
            path: '/reports',
            element: (
              <RoleGuard permissions={[PERMISSIONS.REPORT_VIEW]}>
                <ReportsPage />
              </RoleGuard>
            ),
          },
          {
            path: '/analytics',
            element: (
              <RoleGuard permissions={[PERMISSIONS.REPORT_VIEW]}>
                <AnalyticsPage />
              </RoleGuard>
            ),
          },
          { path: '/notifications', element: <NotificationsPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
      {
        element: <StudentLayout />,
        children: [
          {
            path: '/students',
            element: (
              <RoleGuard permissions={[PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENTS_READ]}>
                <StudentsPage />
              </RoleGuard>
            ),
          },
        ],
      },
      {
        element: <LecturerLayout />,
        children: [
          {
            path: '/lecturers',
            element: (
              <RoleGuard permissions={[PERMISSIONS.STUDENT_READ, PERMISSIONS.LECTURERS_READ]}>
                <LecturersPage />
              </RoleGuard>
            ),
          },
        ],
      },
      {
        element: <ExamLayout />,
        children: [
          {
            path: '/halls',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.HALL_ALLOCATE,
                  PERMISSIONS.SCHEDULE_CREATE,
                  PERMISSIONS.SCHEDULE_APPROVE,
                ]}
              >
                <HallsPage />
              </RoleGuard>
            ),
          },
          {
            path: '/schedule',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.SCHEDULE_CREATE,
                  PERMISSIONS.SCHEDULE_APPROVE,
                  PERMISSIONS.HALL_ALLOCATE,
                ]}
              >
                <SchedulePage />
              </RoleGuard>
            ),
          },
          {
            path: '/registration',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.REGISTRATION_CREATE,
                  PERMISSIONS.REGISTRATION_APPROVE,
                  PERMISSIONS.HALL_ALLOCATE,
                ]}
              >
                <RegistrationPage />
              </RoleGuard>
            ),
          },
          {
            path: '/papers',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.PAPER_SUBMIT,
                  PERMISSIONS.PAPER_REVIEW,
                  PERMISSIONS.PAPER_APPROVE,
                  PERMISSIONS.PAPER_PRINT_AUTHORIZE,
                ]}
              >
                <PapersPage />
              </RoleGuard>
            ),
          },
          {
            path: '/conduct',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.CONDUCT_RECORD,
                  PERMISSIONS.HALL_ALLOCATE,
                  PERMISSIONS.SCHEDULE_APPROVE,
                ]}
              >
                <ConductPage />
              </RoleGuard>
            ),
          },
          {
            path: '/grading',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.MARKS_ENTER,
                  PERMISSIONS.GRADE_VERIFY,
                  PERMISSIONS.GRADE_APPROVE,
                ]}
              >
                <GradingPage />
              </RoleGuard>
            ),
          },
          {
            path: '/verification',
            element: (
              <RoleGuard
                permissions={[
                  PERMISSIONS.GRADE_VERIFY,
                  PERMISSIONS.GRADE_APPROVE,
                  PERMISSIONS.GRADE_CORRECT,
                ]}
              >
                <VerificationPage />
              </RoleGuard>
            ),
          },
          { path: '/results', element: <ResultsPage /> },
          { path: '/appeals', element: <AppealsPage /> },
          { path: '/transcripts', element: <TranscriptsPage /> },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);
