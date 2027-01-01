import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Plus,
  Printer,
} from 'lucide-react';
import { PERMISSIONS } from '@nsbm/shared';
import {
  ApiError,
  apiGet,
  apiPost,
  buildQuery,
  type PaginatedResponse,
} from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatCount, formatDateTime, formatGpa } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, MetricCard } from '@/components/ui/Card';
import { SelectField } from '@/components/ui/Select';
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';

interface TranscriptRequestRecord {
  id: string;
  studentId: string;
  status: 'requested' | 'processing' | 'issued' | 'rejected' | string;
  requestedAt: string;
  issuedAt?: string | null;
  student?: {
    id: string;
    registrationNo: string;
    user?: { id: string; fullName: string; email?: string };
    programme?: { name: string; code?: string };
  };
  transcripts?: Array<{
    id: string;
    fileKey: string;
    issuedAt: string;
  }>;
}

interface TranscriptCourseEntry {
  courseCode: string;
  courseTitle: string;
  credits: number;
  gradeLetter: string;
  gradePoints: number;
  semesterLabel?: string;
}

interface TranscriptPayload {
  requestId: string;
  issuedAt: string;
  fileKey?: string;
  downloadToken?: string;
  student: {
    fullName: string;
    registrationNo: string;
    programme?: string;
  };
  cgpa: number | string;
  totalCredits: number;
  courses: TranscriptCourseEntry[];
}

export function TranscriptsPage() {
  const { hasPermission } = useAuth();
  const { success, error: showError } = useToast();

  const canIssue = hasPermission(PERMISSIONS.TRANSCRIPT_ISSUE);

  const [requests, setRequests] = React.useState<TranscriptRequestRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [requesting, setRequesting] = React.useState(false);
  const [issueTarget, setIssueTarget] = React.useState<TranscriptRequestRecord | null>(null);
  const [issuing, setIssuing] = React.useState(false);

  const [previewPayload, setPreviewPayload] = React.useState<TranscriptPayload | null>(null);
  const [loadingPreview, setLoadingPreview] = React.useState(false);

  const loadRequests = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiGet<
        PaginatedResponse<TranscriptRequestRecord> | TranscriptRequestRecord[]
      >(
        `/api/v1/transcripts${buildQuery({
          page,
          pageSize: 25,
          status: statusFilter === 'all' ? undefined : statusFilter,
        })}`,
      );
      if (Array.isArray(res)) {
        setRequests(res);
        setTotal(res.length);
      } else {
        setRequests(res.items ?? []);
        setTotal(res.total ?? 0);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load transcript requests.');
      setRequests([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  React.useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleRequestTranscript = async () => {
    setRequesting(true);
    try {
      await apiPost('/api/v1/transcripts', {});
      success(
        'Transcript requested',
        'Your request has been queued with the Examinations Division.',
      );
      await loadRequests();
    } catch (err) {
      showError(
        'Request failed',
        err instanceof ApiError ? err.message : 'Unable to submit transcript request.',
      );
    } finally {
      setRequesting(false);
    }
  };

  const handleIssueTranscript = async () => {
    if (!issueTarget) return;
    setIssuing(true);
    try {
      await apiPost(`/api/v1/transcripts/${issueTarget.id}/issue`, {});
      success('Transcript issued', 'Official transcript signed and ready for download.');
      setIssueTarget(null);
      await loadRequests();
    } catch (err) {
      showError(
        'Issue failed',
        err instanceof ApiError ? err.message : 'Unable to issue transcript.',
      );
    } finally {
      setIssuing(false);
    }
  };

  const handleDownloadTranscript = async (id: string) => {
    setLoadingPreview(true);
    try {
      const payload = await apiGet<TranscriptPayload>(`/api/v1/transcripts/${id}/download`);
      setPreviewPayload(payload);
    } catch (err) {
      showError(
        'Download unavailable',
        err instanceof ApiError ? err.message : 'Unable to retrieve official transcript.',
      );
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownloadJsonSummary = () => {
    if (!previewPayload) return;
    const blob = new Blob([JSON.stringify(previewPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `transcript-${previewPayload.student.registrationNo || previewPayload.requestId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const pendingCount = requests.filter(
    (r) => r.status === 'requested' || r.status === 'processing',
  ).length;
  const issuedCount = requests.filter((r) => r.status === 'issued').length;

  const columns = React.useMemo<ColumnDef<TranscriptRequestRecord, unknown>[]>(
    () => [
      ...(canIssue
        ? [
            {
              id: 'student',
              header: 'Student',
              cell: ({ row }: { row: { original: TranscriptRequestRecord } }) => (
                <div>
                  <div className="font-medium text-ink-primary">
                    {row.original.student?.user?.fullName ?? '—'}
                  </div>
                  <div className="text-[12px] text-ink-secondary tabular-nums">
                    {row.original.student?.registrationNo ?? '—'}
                  </div>
                </div>
              ),
            } satisfies ColumnDef<TranscriptRequestRecord, unknown>,
          ]
        : []),
      {
        id: 'requestId',
        header: 'Request reference',
        cell: ({ row }) => (
          <span className="font-medium text-ink-primary tabular-nums">
            {row.original.id.slice(0, 8).toUpperCase()}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'requestedAt',
        header: 'Requested',
        cell: ({ row }) => (
          <span className="text-ink-secondary">{formatDateTime(row.original.requestedAt)}</span>
        ),
      },
      {
        id: 'issuedAt',
        header: 'Issued',
        cell: ({ row }) => (
          <span className="text-ink-secondary">{formatDateTime(row.original.issuedAt)}</span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            {canIssue && row.original.status !== 'issued' && (
              <Button size="sm" onClick={() => setIssueTarget(row.original)}>
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                Issue transcript
              </Button>
            )}
            {row.original.status === 'issued' && (
              <Button
                variant="outline"
                size="sm"
                isLoading={loadingPreview}
                onClick={() => handleDownloadTranscript(row.original.id)}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                View & download
              </Button>
            )}
          </div>
        ),
      },
    ],
    [canIssue, loadingPreview],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic transcripts"
        description={
          canIssue
            ? 'Process student transcript requests and issue signed official transcripts.'
            : 'Request an official academic transcript and download issued copies.'
        }
        action={
          !canIssue ? (
            <Button onClick={handleRequestTranscript} isLoading={requesting}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Request transcript
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          label="Total requests"
          value={formatCount(total)}
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Pending issuance"
          value={formatCount(pendingCount)}
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Issued transcripts"
          value={formatCount(issuedCount)}
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <SelectField
              label="Filter by status"
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All statuses' },
                { value: 'requested', label: 'Requested' },
                { value: 'processing', label: 'Processing' },
                { value: 'issued', label: 'Issued' },
                { value: 'rejected', label: 'Rejected' },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={requests}
        total={total}
        page={page}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={loadRequests}
        emptyTitle="No transcript requests"
        emptyDescription={
          canIssue
            ? 'No student transcript requests match the selected filter.'
            : 'Click "Request transcript" to order an official academic transcript.'
        }
        getRowId={(r) => r.id}
      />

      <ConfirmDialog
        open={Boolean(issueTarget)}
        onOpenChange={(o) => !o && setIssueTarget(null)}
        title="Issue official transcript"
        description={`Generate a signed academic transcript for ${issueTarget?.student?.user?.fullName ?? 'this student'} (${issueTarget?.student?.registrationNo ?? ''})?`}
        confirmLabel="Issue transcript"
        isLoading={issuing}
        onConfirm={handleIssueTranscript}
      />

      <Dialog open={Boolean(previewPayload)} onOpenChange={(o) => !o && setPreviewPayload(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Official academic transcript</DialogTitle>
            <DialogDescription>
              Issued {formatDateTime(previewPayload?.issuedAt)}
            </DialogDescription>
          </DialogHeader>

          {previewPayload && (
            <div className="space-y-4">
              <div className="grid gap-3 rounded-control border border-border bg-surface p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[12px] text-ink-secondary">Student</p>
                  <p className="text-[14px] font-semibold text-ink-primary">
                    {previewPayload.student.fullName}
                  </p>
                  <p className="text-[13px] text-ink-secondary tabular-nums">
                    {previewPayload.student.registrationNo}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[12px] text-ink-secondary">Cumulative GPA</p>
                  <p className="text-[20px] font-semibold text-brand-primary tabular-nums">
                    {formatGpa(Number(previewPayload.cgpa ?? 0))}
                  </p>
                  <p className="text-[12px] text-ink-secondary tabular-nums">
                    {formatCount(previewPayload.totalCredits)} total credits
                  </p>
                </div>
              </div>

              <div className="max-h-[320px] overflow-y-auto rounded-control border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Course</TableHead>
                      <TableHead>Credits</TableHead>
                      <TableHead>Grade</TableHead>
                      <TableHead className="text-right">Points</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(previewPayload.courses ?? []).map((c, idx) => (
                      <TableRow key={`${c.courseCode}-${idx}`}>
                        <TableCell>
                          <div className="font-medium text-ink-primary">{c.courseCode}</div>
                          <div className="text-[12px] text-ink-secondary">{c.courseTitle}</div>
                        </TableCell>
                        <TableCell className="tabular-nums">{c.credits}</TableCell>
                        <TableCell className="font-medium">{c.gradeLetter}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {Number(c.gradePoints).toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {(!previewPayload.courses || previewPayload.courses.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-ink-secondary">
                          No published courses recorded on this transcript.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print
                </Button>
                <Button onClick={handleDownloadJsonSummary}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download record
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
