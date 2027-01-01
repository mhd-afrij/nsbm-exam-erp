import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  CalendarClock,
  CheckSquare,
  Download,
  Gavel,
  GraduationCap,
} from 'lucide-react';
import { ApiError, apiGet } from '@/lib/api-client';
import { formatCount, formatPercent } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, MetricCard } from '@/components/ui/Card';
import { SkeletonBlock, SkeletonReveal } from '@/components/ui/SkeletonReveal';
import { useToast } from '@/components/ui/Toast';

interface AnalyticsOverview {
  totalStudents: number;
  activeSessions: number;
  pendingApprovals: number;
  openAppeals: number;
  passRate: number;
}

interface GradeBucket {
  gradeLetter: string;
  count: number;
  percentage?: number;
}

interface ExamSummary {
  totalGraded: number;
  passRate: number;
  gradeDistribution: GradeBucket[];
}

export function AnalyticsPage() {
  const { success, error: showError } = useToast();

  const [overview, setOverview] = React.useState<AnalyticsOverview | null>(null);
  const [summary, setSummary] = React.useState<ExamSummary | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);

  const loadAnalytics = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [ovRes, sumRes] = await Promise.all([
        apiGet<AnalyticsOverview>('/api/v1/analytics/overview'),
        apiGet<ExamSummary>('/api/v1/reports/exam-summary'),
      ]);
      setOverview(ovRes);
      setSummary(sumRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load analytics overview.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const base = import.meta.env.VITE_API_URL ?? '';
      const response = await fetch(`${base}/api/v1/reports/export/csv`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Export failed.');
      const csvText = await response.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `nsbm-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      success('CSV exported', 'Analytics summary downloaded.');
    } catch {
      showError('Export failed', 'Unable to export analytics CSV.');
    } finally {
      setExporting(false);
    }
  };

  const buckets = summary?.gradeDistribution ?? [];
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examination analytics"
        description="Live KPI overview of student cohorts, active sessions, approval queues, appeals, and pass rates."
        action={
          <Button onClick={handleExportCsv} isLoading={exporting}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      {error && (
        <Card className="border-status-rejected-border bg-status-rejected-bg/40">
          <CardContent className="flex items-center justify-between gap-4">
            <p className="text-[13px] font-medium text-status-rejected">{error}</p>
            <Button variant="outline" size="sm" onClick={loadAnalytics}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Total students"
          value={isLoading ? '—' : formatCount(overview?.totalStudents ?? 0)}
          icon={<GraduationCap className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Active sessions"
          value={isLoading ? '—' : formatCount(overview?.activeSessions ?? 0)}
          icon={<CalendarClock className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Pending approvals"
          value={isLoading ? '—' : formatCount(overview?.pendingApprovals ?? 0)}
          icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Open appeals"
          value={isLoading ? '—' : formatCount(overview?.openAppeals ?? 0)}
          icon={<Gavel className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Overall pass rate"
          value={isLoading ? '—' : formatPercent(overview?.passRate ?? 0)}
          icon={<Award className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Grade distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <SkeletonReveal
              loading={isLoading}
              ariaLabel="Loading grade distribution"
              skeleton={
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <SkeletonBlock key={i} className="h-7 w-full rounded-control" />
                  ))}
                </div>
              }
            >
              {buckets.length === 0 ? (
                <p className="text-[13px] text-ink-secondary">
                  No graded records available yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {buckets.map((b) => {
                    const widthPct = Math.round((b.count / maxCount) * 100);
                    return (
                      <div key={b.gradeLetter} className="space-y-1">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-ink-primary">{b.gradeLetter}</span>
                          <span className="tabular-nums text-ink-secondary">
                            {formatCount(b.count)}
                            {b.percentage !== undefined ? ` (${formatPercent(b.percentage)})` : ''}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                          <div
                            className="h-full rounded-full bg-brand-primary transition-[width]"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SkeletonReveal>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Operational queues</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              to="/verification"
              className="flex items-center justify-between rounded-control border border-border bg-surface p-3 hover:border-brand-primary"
            >
              <div>
                <p className="text-[14px] font-medium text-ink-primary">Grade verification</p>
                <p className="text-[12px] text-ink-secondary tabular-nums">
                  {formatCount(overview?.pendingApprovals ?? 0)} awaiting approval
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            </Link>

            <Link
              to="/appeals"
              className="flex items-center justify-between rounded-control border border-border bg-surface p-3 hover:border-brand-primary"
            >
              <div>
                <p className="text-[14px] font-medium text-ink-primary">Result appeals</p>
                <p className="text-[12px] text-ink-secondary tabular-nums">
                  {formatCount(overview?.openAppeals ?? 0)} open appeals
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            </Link>

            <Link
              to="/reports"
              className="flex items-center justify-between rounded-control border border-border bg-surface p-3 hover:border-brand-primary"
            >
              <div>
                <p className="text-[14px] font-medium text-ink-primary">Detailed reports</p>
                <p className="text-[12px] text-ink-secondary">
                  Course pass/fail & attendance breakdowns
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
