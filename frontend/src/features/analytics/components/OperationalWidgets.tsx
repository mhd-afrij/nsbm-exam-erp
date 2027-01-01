import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  Server,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import type {
  DashboardAnalyticsResponse,
  DrillDownMetric,
} from '../types/analytics.types';

interface OperationalWidgetsProps {
  data: DashboardAnalyticsResponse;
  onDrillDown: (metric: DrillDownMetric, label: string) => void;
}

const CARD_CLS =
  'flex flex-col rounded-[12px] border border-border bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]';

export function OperationalWidgetsGrid({
  data,
  onDrillDown,
}: OperationalWidgetsProps) {
  const pendingTasks = React.useMemo(
    () => [
      {
        id: 'pending-reg',
        label: 'Pending exam registrations',
        count: data.kpis.pendingRegistrations,
        metric: 'registrations' as DrillDownMetric,
        route: '/registration',
      },
      {
        id: 'pending-papers',
        label: 'Question papers awaiting approval',
        count: data.kpis.papersPendingApproval,
        metric: 'papers' as DrillDownMetric,
        route: '/papers',
      },
      {
        id: 'pending-grades',
        label: 'Grade sheets pending verification',
        count: data.kpis.pendingGradeSheets,
        metric: 'grades' as DrillDownMetric,
        route: '/verification',
      },
      {
        id: 'pending-appeals',
        label: 'Open student grade appeals',
        count: data.kpis.pendingAppeals,
        metric: 'appeals' as DrillDownMetric,
        route: '/appeals',
      },
    ],
    [data.kpis],
  );

  const notifications = React.useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      meta: string;
      tone: 'critical' | 'warning' | 'info';
    }> = [];
    for (const alert of data.alerts.slice(0, 3)) {
      items.push({
        id: `alert-${alert.id}`,
        title: alert.title,
        meta: alert.detail,
        tone: alert.severity,
      });
    }
    for (const act of data.activityTimeline.slice(0, 3)) {
      items.push({
        id: `act-${act.id}`,
        title: `${act.actorName} ${act.action}`,
        meta: new Date(act.createdAt).toLocaleString(),
        tone: 'info',
      });
    }
    return items.slice(0, 5);
  }, [data.alerts, data.activityTimeline]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* 1. Operational Alerts */}
      <div className={cn(CARD_CLS, 'lg:col-span-4')}>
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-status-review-text" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary">
              Operational Alerts
            </h3>
          </div>
          <Badge variant={data.alerts.length > 0 ? 'review' : 'approved'}>
            {data.alerts.length} active
          </Badge>
        </div>

        <div className="mt-3 flex-1 space-y-2">
          {data.alerts.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg bg-status-approved-bg p-3 text-[12px] text-status-approved-text">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>No blocking operational alerts.</span>
            </div>
          ) : (
            data.alerts.slice(0, 4).map((alert) => (
              <button
                key={alert.id}
                type="button"
                onClick={() => onDrillDown(alert.metric, alert.title)}
                className={cn(
                  'w-full rounded-lg border p-2.5 text-left transition-colors hover:border-[#2563EB]/50',
                  alert.severity === 'critical'
                    ? 'border-status-rejected-border bg-status-rejected-bg/70'
                    : alert.severity === 'warning'
                      ? 'border-[#FEDF89] bg-status-review-bg/70'
                      : 'border-border bg-surface/70',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] font-semibold text-ink-primary">
                    {alert.title}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-secondary">
                  {alert.detail}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* 2. Approval Pipeline */}
      <div className={cn(CARD_CLS, 'lg:col-span-4')}>
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary">
              Approval Pipeline
            </h3>
          </div>
          <span className="text-[11px] text-ink-secondary">Papers &amp; Grades</span>
        </div>

        <div className="mt-3 space-y-3">
          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-ink-secondary">
              Question Papers
            </p>
            <div className="grid grid-cols-3 gap-2">
              {data.paperPipeline.map((p) => (
                <div
                  key={p.status}
                  className="rounded-lg border border-border bg-surface/70 px-2.5 py-2"
                >
                  <div className="text-[16px] font-semibold tabular-nums text-ink-primary">
                    {p.count}
                  </div>
                  <div className="truncate text-[11px] capitalize text-ink-secondary">
                    {p.status.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-ink-secondary">
              Grade Sheets
            </p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {data.gradePipeline.map((g) => (
                <div
                  key={g.status}
                  className="rounded-lg border border-border bg-surface/70 px-2 py-1.5 text-center"
                >
                  <div className="text-[14px] font-semibold tabular-nums text-ink-primary">
                    {g.count}
                  </div>
                  <div className="truncate text-[10px] capitalize text-ink-secondary">
                    {g.status}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Upcoming Examinations */}
      <div className={cn(CARD_CLS, 'lg:col-span-4')}>
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary">
              Upcoming Examinations
            </h3>
          </div>
          <Link
            to="/schedule"
            className="text-[12px] font-medium text-[#2563EB] hover:underline"
          >
            View schedule
          </Link>
        </div>

        <div className="mt-3 max-h-56 flex-1 space-y-2 overflow-auto">
          {data.upcomingExams.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-ink-secondary">
              No upcoming examinations scheduled.
            </p>
          ) : (
            data.upcomingExams.map((exam) => (
              <div
                key={exam.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-[12px]"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-ink-primary">
                    {exam.courseCode} · {exam.courseTitle}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-secondary">
                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{new Date(exam.startsAt).toLocaleDateString()}</span>
                    {exam.halls.length > 0 && (
                      <span className="truncate">· {exam.halls.join(', ')}</span>
                    )}
                  </div>
                </div>
                <Badge variant="submitted">{exam.registeredCount} reg</Badge>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 4. Pending Tasks */}
      <div className={cn(CARD_CLS, 'lg:col-span-4')}>
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary">
              Pending Tasks
            </h3>
          </div>
          <span className="text-[11px] text-ink-secondary">Action queue</span>
        </div>

        <div className="mt-3 space-y-2">
          {pendingTasks.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => onDrillDown(task.metric, task.label)}
              className="flex w-full items-center justify-between rounded-lg border border-border bg-surface/50 px-3 py-2 text-left text-[12px] transition-colors hover:border-[#2563EB]/50 hover:bg-card"
            >
              <span className="truncate font-medium text-ink-primary">
                {task.label}
              </span>
              <span
                className={cn(
                  'ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                  task.count > 0
                    ? 'bg-status-review-bg text-[#B7791F]'
                    : 'bg-status-approved-bg text-status-approved-text',
                )}
              >
                {task.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 5. Notification Feed */}
      <div className={cn(CARD_CLS, 'lg:col-span-4')}>
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary">
              Notification Feed
            </h3>
          </div>
          <Link
            to="/notifications"
            className="text-[12px] font-medium text-[#2563EB] hover:underline"
          >
            All notifications
          </Link>
        </div>

        <div className="mt-3 flex-1 divide-y divide-border">
          {notifications.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-ink-secondary">
              No new notifications.
            </p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="flex items-start gap-2.5 py-2 text-[12px]">
                <span
                  className={cn(
                    'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                    n.tone === 'critical'
                      ? 'bg-[#DC5555]'
                      : n.tone === 'warning'
                        ? 'bg-[#E9A23B]'
                        : 'bg-[#2563EB]',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink-primary">{n.title}</p>
                  <p className="truncate text-[11px] text-ink-secondary">{n.meta}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 6. System Health */}
      <div className={cn(CARD_CLS, 'lg:col-span-4')}>
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-status-approved-text" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary">
              System Health
            </h3>
          </div>
          <Badge variant="approved">{data.systemHealth.database}</Badge>
        </div>

        <div className="mt-3 space-y-2 text-[12px]">
          <div className="flex items-center justify-between rounded-lg bg-surface px-3 py-2">
            <span className="text-ink-secondary">Active users</span>
            <span className="font-semibold tabular-nums text-ink-primary">
              {data.systemHealth.activeUsers}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-surface px-3 py-2">
            <span className="text-ink-secondary">Audit records</span>
            <span className="font-semibold tabular-nums text-ink-primary">
              {data.systemHealth.totalAuditLogs}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-surface px-3 py-2">
            <span className="text-ink-secondary">Records analyzed</span>
            <span className="font-semibold tabular-nums text-status-approved-text">
              {data.dataMeta.recordsAnalyzed}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link
              to="/schedule"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-[12px] font-medium text-ink-primary transition-colors hover:border-[#2563EB]/50 hover:bg-surface"
            >
              <Calendar className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              Schedule
            </Link>
            <Link
              to="/halls"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-[12px] font-medium text-ink-primary transition-colors hover:border-[#2563EB]/50 hover:bg-surface"
            >
              <Building2 className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              Halls
            </Link>
          </div>
        </div>
      </div>

      {/* 7. Recent Activity / ActivityTimeline */}
      <div className={cn(CARD_CLS, 'lg:col-span-12')}>
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary">
              Recent Activity Timeline
            </h3>
          </div>
          <Link
            to="/audit"
            className="text-[12px] font-medium text-[#2563EB] hover:underline"
          >
            Audit log
          </Link>
        </div>

        <div className="mt-2 divide-y divide-border">
          {data.activityTimeline.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-ink-secondary">
              No recent audit events recorded.
            </p>
          ) : (
            data.activityTimeline.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12px]"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-ink-primary">
                    {item.actorName}
                  </span>{' '}
                  <span className="text-ink-secondary">{item.action}</span>{' '}
                  <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-medium text-brand-primary">
                    {item.entityType}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] tabular-nums text-ink-secondary">
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
