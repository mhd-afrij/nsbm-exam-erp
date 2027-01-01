import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  Award,
  BarChart3,
  Download,
  FileSpreadsheet,
  Users,
} from 'lucide-react';
import { apiGet, buildQuery, ApiError } from '@/lib/api-client';
import { formatCount, formatPercent } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, MetricCard } from '@/components/ui/Card';
import { SelectField } from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';

interface ExamSessionOption {
  id: string;
  name: string;
}

interface GradeBucket {
  gradeLetter: string;
  count: number;
  percentage?: number;
}

interface CourseSummaryRow {
  courseCode: string;
  courseTitle: string;
  totalStudents: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  averageMark?: number | null;
}

interface ExamSummaryResponse {
  totalGraded: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  averageMark?: number | null;
  gradeDistribution: GradeBucket[];
  courses?: CourseSummaryRow[];
}

interface AttendanceSummaryRow {
  scheduleId?: string;
  courseCode: string;
  courseTitle: string;
  expectedCount: number;
  presentCount: number;
  absentCount: number;
  attendanceRate: number;
}

interface AttendanceSummaryResponse {
  totalExpected: number;
  totalPresent: number;
  totalAbsent: number;
  attendanceRate: number;
  records: AttendanceSummaryRow[];
}

export function ReportsPage() {
  const { success, error: showError } = useToast();

  const [tab, setTab] = React.useState<'exam' | 'attendance'>('exam');
  const [sessions, setSessions] = React.useState<ExamSessionOption[]>([]);
  const [selectedSessionId, setSelectedSessionId] = React.useState<string>('all');

  const [examSummary, setExamSummary] = React.useState<ExamSummaryResponse | null>(null);
  const [attendanceSummary, setAttendanceSummary] =
    React.useState<AttendanceSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);

  React.useEffect(() => {
    void (async () => {
      try {
        const res = await apiGet<{ items?: ExamSessionOption[] } | ExamSessionOption[]>(
          '/api/v1/exam-sessions?page=1&pageSize=50',
        );
        setSessions(Array.isArray(res) ? res : res.items ?? []);
      } catch {
        // non-blocking
      }
    })();
  }, []);

  const loadReports = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const qs = buildQuery({
      examSessionId: selectedSessionId === 'all' ? undefined : selectedSessionId,
    });
    try {
      const [examRes, attRes] = await Promise.all([
        apiGet<ExamSummaryResponse>(`/api/v1/reports/exam-summary${qs}`),
        apiGet<AttendanceSummaryResponse>(`/api/v1/reports/attendance-summary${qs}`),
      ]);
      setExamSummary(examRes);
      setAttendanceSummary(attRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load reports.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedSessionId]);

  React.useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const base = import.meta.env.VITE_API_URL ?? '';
      const qs = buildQuery({
        examSessionId: selectedSessionId === 'all' ? undefined : selectedSessionId,
        type: tab,
      });
      const response = await fetch(`${base}/api/v1/reports/export/csv${qs}`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Export failed.');
      }
      const csvText = await response.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `nsbm-${tab}-report-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      success('CSV exported', 'Report downloaded to your device.');
    } catch {
      showError('Export failed', 'Unable to download the CSV report.');
    } finally {
      setExporting(false);
    }
  };

  const courseColumns = React.useMemo<ColumnDef<CourseSummaryRow, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-ink-primary">{row.original.courseCode}</div>
            <div className="text-[12px] text-ink-secondary">{row.original.courseTitle}</div>
          </div>
        ),
      },
      {
        id: 'students',
        header: 'Graded',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatCount(row.original.totalStudents)}</span>
        ),
      },
      {
        id: 'passed',
        header: 'Passed',
        cell: ({ row }) => (
          <span className="tabular-nums text-status-approved">
            {formatCount(row.original.passedCount)}
          </span>
        ),
      },
      {
        id: 'failed',
        header: 'Failed',
        cell: ({ row }) => (
          <span className="tabular-nums text-status-rejected">
            {formatCount(row.original.failedCount)}
          </span>
        ),
      },
      {
        id: 'passRate',
        header: 'Pass rate',
        cell: ({ row }) => (
          <Badge variant={row.original.passRate >= 50 ? 'approved' : 'rejected'}>
            {formatPercent(row.original.passRate)}
          </Badge>
        ),
      },
    ],
    [],
  );

  const attendanceColumns = React.useMemo<ColumnDef<AttendanceSummaryRow, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-ink-primary">{row.original.courseCode}</div>
            <div className="text-[12px] text-ink-secondary">{row.original.courseTitle}</div>
          </div>
        ),
      },
      {
        id: 'expected',
        header: 'Expected',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatCount(row.original.expectedCount)}</span>
        ),
      },
      {
        id: 'present',
        header: 'Present',
        cell: ({ row }) => (
          <span className="tabular-nums text-status-approved">
            {formatCount(row.original.presentCount)}
          </span>
        ),
      },
      {
        id: 'absent',
        header: 'Absent',
        cell: ({ row }) => (
          <span className="tabular-nums text-status-rejected">
            {formatCount(row.original.absentCount)}
          </span>
        ),
      },
      {
        id: 'rate',
        header: 'Attendance rate',
        cell: ({ row }) => (
          <Badge variant={row.original.attendanceRate >= 75 ? 'approved' : 'review'}>
            {formatPercent(row.original.attendanceRate)}
          </Badge>
        ),
      },
    ],
    [],
  );

  const distribution = examSummary?.gradeDistribution ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examination reports"
        description="Review pass/fail distributions, course-level outcomes, and attendance summaries."
        action={
          <Button onClick={handleExportCsv} isLoading={exporting}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total graded"
          value={formatCount(examSummary?.totalGraded ?? 0)}
          icon={<FileSpreadsheet className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Overall pass rate"
          value={formatPercent(examSummary?.passRate ?? 0)}
          detail={`${formatCount(examSummary?.passedCount ?? 0)} passed`}
          icon={<Award className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Mean mark"
          value={
            examSummary?.averageMark !== null && examSummary?.averageMark !== undefined
              ? examSummary.averageMark.toFixed(1)
              : '—'
          }
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Attendance rate"
          value={formatPercent(attendanceSummary?.attendanceRate ?? 0)}
          detail={`${formatCount(attendanceSummary?.totalPresent ?? 0)} of ${formatCount(
            attendanceSummary?.totalExpected ?? 0,
          )}`}
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <SelectField
              label="Examination session"
              value={selectedSessionId}
              onValueChange={setSelectedSessionId}
              options={[
                { value: 'all', label: 'All sessions' },
                ...sessions.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'exam' | 'attendance')}>
        <TabsList>
          <TabsTrigger value="exam">Exam & grade summary</TabsTrigger>
          <TabsTrigger value="attendance">Attendance summary</TabsTrigger>
        </TabsList>

        <TabsContent value="exam" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Grade distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {distribution.length === 0 ? (
                <p className="text-[13px] text-ink-secondary">
                  No grade distribution data available for the selected scope.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {distribution.map((bucket) => (
                    <div
                      key={bucket.gradeLetter}
                      className="flex items-center justify-between rounded-control border border-border bg-surface px-3 py-2.5"
                    >
                      <span className="text-[14px] font-semibold text-ink-primary">
                        {bucket.gradeLetter}
                      </span>
                      <div className="text-right tabular-nums">
                        <span className="text-[14px] font-medium text-ink-primary">
                          {formatCount(bucket.count)}
                        </span>
                        {bucket.percentage !== undefined && (
                          <span className="ml-1.5 text-[12px] text-ink-secondary">
                            ({formatPercent(bucket.percentage)})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <DataTable
            columns={courseColumns}
            data={examSummary?.courses ?? []}
            total={examSummary?.courses?.length ?? 0}
            page={1}
            pageSize={50}
            onPageChange={() => {}}
            isLoading={isLoading}
            error={error}
            onRetry={loadReports}
            emptyTitle="No course summaries"
            emptyDescription="Course pass/fail summaries will appear once grade sheets are recorded."
            getRowId={(r) => r.courseCode}
          />
        </TabsContent>

        <TabsContent value="attendance" className="space-y-6">
          <DataTable
            columns={attendanceColumns}
            data={attendanceSummary?.records ?? []}
            total={attendanceSummary?.records?.length ?? 0}
            page={1}
            pageSize={50}
            onPageChange={() => {}}
            isLoading={isLoading}
            error={error}
            onRetry={loadReports}
            emptyTitle="No attendance records"
            emptyDescription="Exam hall attendance summaries will appear once invigilators submit attendance."
            getRowId={(r, i) => r.scheduleId ?? `${r.courseCode}-${i}`}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
