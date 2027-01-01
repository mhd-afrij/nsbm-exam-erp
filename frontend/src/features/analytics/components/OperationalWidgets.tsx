import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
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

export function OperationalWidgetsGrid({
  data,
  onDrillDown,
}: OperationalWidgetsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* 1. Critical Alerts Panel */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between border-b border-border/70 pb-2.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary dark:text-white">
              Operational Alerts
            </h3>
          </div>
          <Badge variant={data.alerts.length > 0 ? 'review' : 'approved'}>
            {data.alerts.length} active
          </Badge>
        </div>

        <div className="mt-3 space-y-2.5">
          {data.alerts.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-[12px] text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>No blocking operational alerts.</span>
            </div>
          ) : (
            data.alerts.map((alert) => (
              <button
                key={alert.id}
                type="button"
                onClick={() => onDrillDown(alert.metric, alert.title)}
                className={cn(
                  'w-full rounded-lg border p-3 text-left transition-colors hover:border-brand-primary/50',
                  alert.severity === 'critical'
                    ? 'border-red-200 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/30'
                    : alert.severity === 'warning'
                      ? 'border-amber-200 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/30'
                      : 'border-border bg-surface/60 dark:border-slate-800 dark:bg-slate-800/40',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-ink-primary dark:text-white">
                    {alert.title}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                </div>
                <p className="mt-0.5 text-[12px] text-ink-secondary dark:text-slate-400">
                  {alert.detail}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* 2. Approval Pipeline & Workflow Status Board */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between border-b border-border/70 pb-2.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary dark:text-white">
              Approval Pipeline
            </h3>
          </div>
          <span className="text-[11px] text-ink-muted">Papers &amp; Grades</span>
        </div>

        <div className="mt-3 space-y-3">
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Question Papers
            </p>
            <div className="grid grid-cols-3 gap-2">
              {data.paperPipeline.map((p) => (
                <div
                  key={p.status}
                  className="rounded-lg border border-border bg-surface/50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="text-[16px] font-semibold text-ink-primary tabular-nums dark:text-white">
                    {p.count}
                  </div>
                  <div className="truncate text-[11px] capitalize text-ink-muted">
                    {p.status.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Grade Sheets
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {data.gradePipeline.map((g) => (
                <div
                  key={g.status}
                  className="rounded-lg border border-border bg-surface/50 px-2 py-1.5 text-center dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="text-[14px] font-semibold text-ink-primary tabular-nums dark:text-white">
                    {g.count}
                  </div>
                  <div className="truncate text-[10px] capitalize text-ink-muted">
                    {g.status}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Upcoming Examinations Calendar & Hall Utilization */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between border-b border-border/70 pb-2.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary dark:text-white">
              Upcoming Examinations
            </h3>
          </div>
          <Link
            to="/schedule"
            className="text-[12px] font-medium text-brand-primary hover:underline dark:text-blue-400"
          >
            View schedule
          </Link>
        </div>

        <div className="mt-3 space-y-2 max-h-60 overflow-auto">
          {data.upcomingExams.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-ink-muted">
              No upcoming examinations scheduled.
            </p>
          ) : (
            data.upcomingExams.map((exam) => (
              <div
                key={exam.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2 text-[12px] dark:border-slate-800"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-ink-primary dark:text-white">
                    {exam.courseCode} · {exam.courseTitle}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                    <Clock className="h-3 w-3" />
                    <span>{new Date(exam.startsAt).toLocaleDateString()}</span>
                    {exam.halls.length > 0 && (
                      <span>· {exam.halls.join(', ')}</span>
                    )}
                  </div>
                </div>
                <Badge variant="submitted">{exam.registeredCount} reg</Badge>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 4. Activity Timeline */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm lg:col-span-2 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between border-b border-border/70 pb-2.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary dark:text-white">
              Recent Activity Timeline
            </h3>
          </div>
          <Link
            to="/audit"
            className="text-[12px] font-medium text-brand-primary hover:underline dark:text-blue-400"
          >
            Audit log
          </Link>
        </div>

        <div className="mt-3 divide-y divide-border/60 dark:divide-slate-800">
          {data.activityTimeline.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-ink-muted">
              No recent audit events recorded.
            </p>
          ) : (
            data.activityTimeline.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-2 text-[12px]"
              >
                <div className="min-w-0">
                  <span className="font-medium text-ink-primary dark:text-white">
                    {item.actorName}
                  </span>{' '}
                  <span className="text-ink-secondary dark:text-slate-400">
                    {item.action}
                  </span>{' '}
                  <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] text-ink-muted dark:bg-slate-800">
                    {item.entityType}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] text-ink-muted tabular-nums">
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 5. System Health & Quick Actions */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between border-b border-border/70 pb-2.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-ink-primary dark:text-white">
              System Health &amp; Quick Links
            </h3>
          </div>
          <Badge variant="approved">{data.systemHealth.database}</Badge>
        </div>

        <div className="mt-3 space-y-2 text-[12px]">
          <div className="flex items-center justify-between rounded-lg bg-surface/60 px-3 py-2 dark:bg-slate-800/60">
            <span className="text-ink-secondary dark:text-slate-300">Active users</span>
            <span className="font-semibold tabular-nums text-ink-primary dark:text-white">
              {data.systemHealth.activeUsers}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-surface/60 px-3 py-2 dark:bg-slate-800/60">
            <span className="text-ink-secondary dark:text-slate-300">Audit records</span>
            <span className="font-semibold tabular-nums text-ink-primary dark:text-white">
              {data.systemHealth.totalAuditLogs}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-surface/60 px-3 py-2 dark:bg-slate-800/60">
            <span className="text-ink-secondary dark:text-slate-300">Data source</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              PostgreSQL ({data.dataMeta.recordsAnalyzed} rows)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <Link
              to="/schedule"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-[12px] font-medium hover:border-brand-primary/50 dark:border-slate-700"
            >
              <Calendar className="h-3.5 w-3.5 text-brand-primary" />
              Schedule
            </Link>
            <Link
              to="/halls"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-[12px] font-medium hover:border-brand-primary/50 dark:border-slate-700"
            >
              <Building2 className="h-3.5 w-3.5 text-brand-primary" />
              Halls
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
