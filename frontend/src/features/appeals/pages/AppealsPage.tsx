import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  Clock,
  FileText,
  Gavel,
  Paperclip,
  Plus,
  Upload,
  XCircle,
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
import { formatCount, formatDate, formatDateTime } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, MetricCard } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';

interface AppealAttachmentMeta {
  id?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fileKey?: string;
  checksum?: string;
}

interface AppealDecisionRecord {
  id: string;
  outcome: 'approved' | 'rejected' | string;
  reason: string;
  decidedAt: string;
  decider?: { id: string; fullName: string };
}

interface AppealRecord {
  id: string;
  resultId: string;
  appealType: string;
  justification: string;
  status: 'submitted' | 'under_review' | 'info_requested' | 'approved' | 'rejected' | string;
  deadlineAt: string;
  submittedAt: string;
  student?: {
    id: string;
    registrationNo: string;
    user?: { id: string; fullName: string };
  };
  result?: {
    id: string;
    gradeLetter?: string;
    rawMark?: number | string;
    courseOffering?: {
      course?: { code: string; title: string };
    };
  };
  attachments?: AppealAttachmentMeta[];
  decisions?: AppealDecisionRecord[];
}

interface PublishedResultOption {
  id: string;
  gradeLetter: string;
  courseCode?: string;
  courseTitle?: string;
  courseOffering?: {
    course?: { code: string; title: string };
  };
}

const APPEAL_TYPES = [
  { value: 're_evaluation', label: 'Script re-evaluation' },
  { value: 'clerical_error', label: 'Clerical / calculation error' },
  { value: 'grade_dispute', label: 'Grade boundary dispute' },
  { value: 'missing_mark', label: 'Missing coursework / mark' },
];

const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export function AppealsPage() {
  const [searchParams] = useSearchParams();
  const initialResultId = searchParams.get('resultId') ?? '';

  const { hasPermission } = useAuth();
  const { success, error: showError } = useToast();

  const canReview = hasPermission(PERMISSIONS.APPEAL_REVIEW);
  const canDecide = hasPermission(PERMISSIONS.APPEAL_DECIDE);
  const isStaff = canReview || canDecide;

  const [appeals, setAppeals] = React.useState<AppealRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Student submit modal
  const [submitOpen, setSubmitOpen] = React.useState(Boolean(initialResultId));
  const [myResults, setMyResults] = React.useState<PublishedResultOption[]>([]);
  const [resultId, setResultId] = React.useState(initialResultId);
  const [appealType, setAppealType] = React.useState('re_evaluation');
  const [justification, setJustification] = React.useState('');
  const [attachment, setAttachment] = React.useState<AppealAttachmentMeta | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Reviewer / HoE modal
  const [activeAppeal, setActiveAppeal] = React.useState<AppealRecord | null>(null);
  const [reviewComment, setReviewComment] = React.useState('');
  const [decisionOutcome, setDecisionOutcome] = React.useState<'approved' | 'rejected'>('approved');
  const [decisionReason, setDecisionReason] = React.useState('');
  const [actionLoading, setActionLoading] = React.useState(false);

  const loadAppeals = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiGet<PaginatedResponse<AppealRecord> | AppealRecord[]>(
        `/api/v1/appeals${buildQuery({
          page,
          pageSize: 25,
          status: statusFilter === 'all' ? undefined : statusFilter,
        })}`,
      );
      if (Array.isArray(res)) {
        setAppeals(res);
        setTotal(res.length);
      } else {
        setAppeals(res.items ?? []);
        setTotal(res.total ?? 0);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load appeals.');
      setAppeals([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  const loadMyResults = React.useCallback(async () => {
    if (isStaff) return;
    try {
      const res = await apiGet<{ results?: PublishedResultOption[] } | PublishedResultOption[]>(
        '/api/v1/results/my',
      );
      const list = Array.isArray(res) ? res : res.results ?? [];
      setMyResults(list);
      if (list.length > 0 && !resultId) {
        setResultId(list[0].id);
      }
    } catch {
      // ignore if user has no published results yet
    }
  }, [isStaff, resultId]);

  React.useEffect(() => {
    void loadAppeals();
  }, [loadAppeals]);

  React.useEffect(() => {
    void loadMyResults();
  }, [loadMyResults]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(null);
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setFileError('Only PDF, JPG, or PNG files are accepted.');
      setAttachment(null);
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFileError('Attachment must be 10 MB or smaller.');
      setAttachment(null);
      return;
    }
    setAttachment({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      fileKey: `appeals/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
      checksum: `size-${file.size}-${file.lastModified}`,
    });
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultId) {
      showError('Select a result', 'Choose the published course result you are appealing.');
      return;
    }
    if (justification.trim().length < 10) {
      showError('Justification required', 'Provide at least 10 characters explaining your appeal.');
      return;
    }
    setSubmitting(true);
    try {
      await apiPost('/api/v1/appeals', {
        resultId,
        appealType,
        justification: justification.trim(),
        attachments: attachment ? [attachment] : [],
      });
      success('Appeal submitted', 'Your appeal has been logged for examination review.');
      setSubmitOpen(false);
      setJustification('');
      setAttachment(null);
      await loadAppeals();
    } catch (err) {
      showError(
        'Submission failed',
        err instanceof ApiError ? err.message : 'Unable to submit appeal.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartReview = async () => {
    if (!activeAppeal) return;
    setActionLoading(true);
    try {
      await apiPost(`/api/v1/appeals/${activeAppeal.id}/review`, {
        comment: reviewComment.trim() || undefined,
      });
      success('Review recorded', 'Appeal status updated to under review.');
      setReviewComment('');
      setActiveAppeal(null);
      await loadAppeals();
    } catch (err) {
      showError(
        'Review failed',
        err instanceof ApiError ? err.message : 'Unable to record review.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleDecide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAppeal) return;
    if (decisionReason.trim().length < 5) {
      showError('Reason required', 'Enter a clear decision reason for the audit log.');
      return;
    }
    setActionLoading(true);
    try {
      await apiPost(`/api/v1/appeals/${activeAppeal.id}/decide`, {
        outcome: decisionOutcome,
        reason: decisionReason.trim(),
      });
      success(
        decisionOutcome === 'approved' ? 'Appeal approved' : 'Appeal rejected',
        decisionOutcome === 'approved'
          ? 'A new grade sheet version and GPA update have been triggered.'
          : 'The student has been notified of the decision.',
      );
      setDecisionReason('');
      setActiveAppeal(null);
      await loadAppeals();
    } catch (err) {
      showError(
        'Decision failed',
        err instanceof ApiError ? err.message : 'Unable to record decision.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const pendingCount = appeals.filter(
    (a) => a.status === 'submitted' || a.status === 'under_review',
  ).length;
  const approvedCount = appeals.filter((a) => a.status === 'approved').length;
  const rejectedCount = appeals.filter((a) => a.status === 'rejected').length;

  const columns = React.useMemo<ColumnDef<AppealRecord, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course & grade',
        cell: ({ row }) => {
          const course = row.original.result?.courseOffering?.course;
          return (
            <div>
              <div className="font-medium text-ink-primary">
                {course?.code ?? 'Course result'}
              </div>
              <div className="text-[12px] text-ink-secondary">
                {course?.title ?? row.original.resultId}
                {row.original.result?.gradeLetter
                  ? ` · Current: ${row.original.result.gradeLetter}`
                  : ''}
              </div>
            </div>
          );
        },
      },
      ...(isStaff
        ? [
            {
              id: 'student',
              header: 'Student',
              cell: ({ row }: { row: { original: AppealRecord } }) => (
                <div>
                  <div className="font-medium text-ink-primary">
                    {row.original.student?.user?.fullName ?? '—'}
                  </div>
                  <div className="text-[12px] text-ink-secondary tabular-nums">
                    {row.original.student?.registrationNo ?? '—'}
                  </div>
                </div>
              ),
            } satisfies ColumnDef<AppealRecord, unknown>,
          ]
        : []),
      {
        id: 'type',
        header: 'Appeal type',
        cell: ({ row }) => (
          <span className="text-ink-primary">
            {APPEAL_TYPES.find((t) => t.value === row.original.appealType)?.label ??
              row.original.appealType.replace(/_/g, ' ')}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'submittedAt',
        header: 'Submitted',
        cell: ({ row }) => (
          <span className="text-ink-secondary">{formatDate(row.original.submittedAt)}</span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveAppeal(row.original);
                setDecisionOutcome('approved');
                setDecisionReason('');
                setReviewComment('');
              }}
            >
              {isStaff ? 'Review & decide' : 'View details'}
            </Button>
          </div>
        ),
      },
    ],
    [isStaff],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Result appeals"
        description={
          isStaff
            ? 'Review student grade appeals, record moderation notes, and issue final decisions.'
            : 'Submit an appeal on a published result and track review progress.'
        }
        action={
          !isStaff ? (
            <Button onClick={() => setSubmitOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Submit appeal
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total appeals"
          value={formatCount(total)}
          icon={<Gavel className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Pending review"
          value={formatCount(pendingCount)}
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Approved"
          value={formatCount(approvedCount)}
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Rejected"
          value={formatCount(rejectedCount)}
          icon={<XCircle className="h-5 w-5" aria-hidden="true" />}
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
                { value: 'submitted', label: 'Submitted' },
                { value: 'under_review', label: 'Under review' },
                { value: 'approved', label: 'Approved' },
                { value: 'rejected', label: 'Rejected' },
              ]}
            />
          </div>
          {!isStaff && (
            <Button variant="secondary" onClick={() => setSubmitOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New appeal
            </Button>
          )}
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={appeals}
        total={total}
        page={page}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={loadAppeals}
        emptyTitle="No appeals found"
        emptyDescription={
          isStaff
            ? 'No student appeals match the selected filter.'
            : 'You have not submitted any result appeals.'
        }
        getRowId={(r) => r.id}
      />

      {/* Student Submit Appeal Modal */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Submit result appeal</DialogTitle>
            <DialogDescription>
              Select a published course result, explain the discrepancy, and optionally attach supporting evidence (PDF, JPG, or PNG up to 10 MB).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitAppeal} className="space-y-4">
            {myResults.length > 0 ? (
              <SelectField
                label="Published result"
                value={resultId}
                onValueChange={setResultId}
                placeholder="Select course result"
                options={myResults.map((r) => ({
                  value: r.id,
                  label: `${r.courseOffering?.course?.code ?? r.courseCode ?? 'Course'} — Grade ${r.gradeLetter}`,
                }))}
              />
            ) : (
              <Input
                label="Result ID"
                value={resultId}
                onChange={(e) => setResultId(e.target.value)}
                placeholder="Paste published result UUID"
                required
              />
            )}

            <SelectField
              label="Appeal type"
              value={appealType}
              onValueChange={setAppealType}
              options={APPEAL_TYPES}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="appeal-justification"
                className="block text-[13px] font-medium text-ink-primary"
              >
                Justification
              </label>
              <textarea
                id="appeal-justification"
                rows={4}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Describe the grading concern or missing assessment details..."
                required
                className="w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[14px] text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="appeal-attachment"
                className="block text-[13px] font-medium text-ink-primary"
              >
                Supporting document (optional)
              </label>
              <label
                htmlFor="appeal-attachment"
                className="flex cursor-pointer items-center justify-between rounded-control border border-dashed border-border-strong bg-surface px-3 py-2.5 text-[13px] text-ink-secondary hover:border-brand-primary"
              >
                <span className="flex items-center gap-2 truncate">
                  <Upload className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                  {attachment
                    ? `${attachment.fileName} (${(attachment.sizeBytes / 1024).toFixed(1)} KB)`
                    : 'Choose PDF, JPG, or PNG (max 10 MB)'}
                </span>
                <input
                  id="appeal-attachment"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {fileError && <p className="text-[12px] text-status-rejected">{fileError}</p>}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setSubmitOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={submitting} loadingText="Submitting...">
                Submit appeal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review & Decision Modal */}
      <Dialog open={Boolean(activeAppeal)} onOpenChange={(o) => !o && setActiveAppeal(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Appeal details & decision</DialogTitle>
            <DialogDescription>
              {activeAppeal?.result?.courseOffering?.course?.code ?? 'Course result'} ·{' '}
              Submitted {formatDateTime(activeAppeal?.submittedAt)}
            </DialogDescription>
          </DialogHeader>

          {activeAppeal && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-surface p-3">
                <div>
                  <p className="text-[13px] font-medium text-ink-primary">
                    {activeAppeal.student?.user?.fullName ?? 'Student'}{' '}
                    {activeAppeal.student?.registrationNo
                      ? `(${activeAppeal.student.registrationNo})`
                      : ''}
                  </p>
                  <p className="text-[12px] text-ink-secondary">
                    Type: {activeAppeal.appealType.replace(/_/g, ' ')} · Deadline:{' '}
                    {formatDate(activeAppeal.deadlineAt)}
                  </p>
                </div>
                <StatusBadge status={activeAppeal.status} />
              </div>

              <div className="space-y-1">
                <p className="text-[12px] font-medium text-ink-secondary">Student justification</p>
                <p className="rounded-control border border-border bg-card p-3 text-[13px] text-ink-primary">
                  {activeAppeal.justification}
                </p>
              </div>

              {activeAppeal.attachments && activeAppeal.attachments.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[12px] font-medium text-ink-secondary">Attachments</p>
                  <ul className="space-y-1">
                    {activeAppeal.attachments.map((att, idx) => (
                      <li
                        key={att.id ?? idx}
                        className="flex items-center justify-between rounded-control border border-border bg-surface px-3 py-2 text-[13px]"
                      >
                        <span className="flex items-center gap-2 truncate text-ink-primary">
                          <Paperclip className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                          {att.fileName}
                        </span>
                        <span className="text-[12px] text-ink-secondary tabular-nums">
                          {(att.sizeBytes / 1024).toFixed(1)} KB
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeAppeal.decisions && activeAppeal.decisions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[12px] font-medium text-ink-secondary">Recorded decision</p>
                  {activeAppeal.decisions.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-control border border-border bg-surface p-3 text-[13px]"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant={d.outcome === 'approved' ? 'approved' : 'rejected'}>
                          {d.outcome === 'approved' ? 'Approved' : 'Rejected'}
                        </Badge>
                        <span className="text-[12px] text-ink-secondary">
                          {formatDateTime(d.decidedAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-ink-primary">{d.reason}</p>
                    </div>
                  ))}
                </div>
              )}

              {canReview && activeAppeal.status === 'submitted' && (
                <div className="space-y-2 border-t border-border pt-4">
                  <Input
                    label="Reviewer note (optional)"
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Initial screening note before formal decision"
                  />
                  <Button
                    variant="secondary"
                    onClick={handleStartReview}
                    isLoading={actionLoading}
                  >
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    Mark under review
                  </Button>
                </div>
              )}

              {canDecide &&
                activeAppeal.status !== 'approved' &&
                activeAppeal.status !== 'rejected' && (
                  <form onSubmit={handleDecide} className="space-y-3 border-t border-border pt-4">
                    <SelectField
                      label="Final decision"
                      value={decisionOutcome}
                      onValueChange={(v) => setDecisionOutcome(v as 'approved' | 'rejected')}
                      options={[
                        { value: 'approved', label: 'Approve appeal (updates grade sheet & GPA)' },
                        { value: 'rejected', label: 'Reject appeal' },
                      ]}
                    />
                    <div className="space-y-1.5">
                      <label
                        htmlFor="decision-reason"
                        className="block text-[13px] font-medium text-ink-primary"
                      >
                        Decision reason
                      </label>
                      <textarea
                        id="decision-reason"
                        rows={3}
                        value={decisionReason}
                        onChange={(e) => setDecisionReason(e.target.value)}
                        placeholder="Provide the official reason recorded in the audit log..."
                        required
                        className="w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[14px] text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      />
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setActiveAppeal(null)}>
                        Close
                      </Button>
                      <Button
                        type="submit"
                        variant={decisionOutcome === 'rejected' ? 'danger' : 'primary'}
                        isLoading={actionLoading}
                      >
                        {decisionOutcome === 'approved' ? 'Approve appeal' : 'Reject appeal'}
                      </Button>
                    </DialogFooter>
                  </form>
                )}

              {(!canDecide ||
                activeAppeal.status === 'approved' ||
                activeAppeal.status === 'rejected') && (
                <DialogFooter>
                  <Button variant="outline" onClick={() => setActiveAppeal(null)}>
                    Close
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
