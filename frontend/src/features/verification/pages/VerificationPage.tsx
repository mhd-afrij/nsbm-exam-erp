import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileWarning,
  History,
  Lock,
  ShieldCheck,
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
import { formatCount, formatDateTime } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, MetricCard } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';

interface GradeSheetRowRecord {
  id: string;
  studentId: string;
  rawMark: number | string;
  gradeLetter: string;
  gradePoints: number | string;
  student?: {
    id: string;
    registrationNo: string;
    user?: { id: string; fullName: string };
  };
}

interface GradeVerificationRecord {
  id: string;
  decision: string;
  comment?: string | null;
  createdAt: string;
  verifier?: { id: string; fullName: string; email?: string };
}

interface GradeApprovalRecord {
  id: string;
  decision: string;
  comment?: string | null;
  createdAt: string;
  approver?: { id: string; fullName: string; email?: string };
}

interface GradeCorrectionRecord {
  id: string;
  fromVersionNo: number;
  toVersionNo: number;
  reason: string;
  createdAt: string;
  requester?: { id: string; fullName: string };
  approver?: { id: string; fullName: string };
}

interface GradeSheetRecord {
  id: string;
  courseOfferingId: string;
  versionNo: number;
  status: 'draft' | 'submitted' | 'verified' | 'approved' | 'locked' | string;
  lockedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  courseOffering?: {
    id: string;
    course?: { id: string; code: string; title: string };
    semester?: {
      semesterNumber: number;
      academicYear?: { yearLabel: string };
    };
  };
  creator?: { id: string; fullName: string };
  rows?: GradeSheetRowRecord[];
  verifications?: GradeVerificationRecord[];
  approvals?: GradeApprovalRecord[];
  corrections?: GradeCorrectionRecord[];
  _count?: { rows?: number };
}

function normalizeList<T>(
  res: PaginatedResponse<T> | { data?: T[]; total?: number } | T[],
): { items: T[]; total: number } {
  if (Array.isArray(res)) return { items: res, total: res.length };
  if ('items' in res && Array.isArray(res.items)) {
    return { items: res.items, total: res.total ?? res.items.length };
  }
  if ('data' in res && Array.isArray(res.data)) {
    return { items: res.data, total: res.total ?? res.data.length };
  }
  return { items: [], total: 0 };
}

export function VerificationPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canVerify = hasPermission(PERMISSIONS.GRADE_VERIFY);
  const canApprove = hasPermission(PERMISSIONS.GRADE_APPROVE);
  const canCorrect =
    hasPermission(PERMISSIONS.GRADE_CORRECT) || hasPermission(PERMISSIONS.GRADE_APPROVE);

  const [sheets, setSheets] = React.useState<GradeSheetRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filterStatus, setFilterStatus] = React.useState('all');

  // Detail modal
  const [detailSheet, setDetailSheet] = React.useState<GradeSheetRecord | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  // Verify modal (HoD / Internal Examiner)
  const [verifySheet, setVerifySheet] = React.useState<GradeSheetRecord | null>(null);
  const [verifyDecision, setVerifyDecision] = React.useState<'verified' | 'changes_requested'>(
    'verified',
  );
  const [verifyComment, setVerifyComment] = React.useState('');
  const [submittingVerify, setSubmittingVerify] = React.useState(false);

  // Approve & Lock modal (HoE)
  const [approveSheet, setApproveSheet] = React.useState<GradeSheetRecord | null>(null);
  const [approveComment, setApproveComment] = React.useState('');
  const [submittingApprove, setSubmittingApprove] = React.useState(false);

  // Post-Lock Versioned Correction modal (HoE)
  const [correctionSheet, setCorrectionSheet] = React.useState<GradeSheetRecord | null>(null);
  const [correctionStudentId, setCorrectionStudentId] = React.useState('');
  const [correctionRawMark, setCorrectionRawMark] = React.useState('');
  const [correctionReason, setCorrectionReason] = React.useState('');
  const [correctionError, setCorrectionError] = React.useState<string | null>(null);
  const [submittingCorrection, setSubmittingCorrection] = React.useState(false);

  const loadQueue = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        status: filterStatus === 'all' ? undefined : filterStatus,
      });
      const res = await apiGet<PaginatedResponse<GradeSheetRecord>>(
        `/api/v1/grading/sheets${qs}`,
      );
      const normalized = normalizeList(res);
      setSheets(normalized.items);
      setTotal(normalized.total);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load grade verification queue.',
      );
    } finally {
      setLoading(false);
    }
  }, [page, filterStatus]);

  React.useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const fetchFullSheet = React.useCallback(
    async (sheetId: string): Promise<GradeSheetRecord | null> => {
      try {
        return await apiGet<GradeSheetRecord>(`/api/v1/grading/sheets/${sheetId}`);
      } catch (err) {
        toast.error(
          'Unable to load grade sheet details',
          err instanceof ApiError ? err.message : 'Please try again.',
        );
        return null;
      }
    },
    [toast],
  );

  const handleOpenDetails = async (sheet: GradeSheetRecord) => {
    setDetailLoading(true);
    setDetailSheet(sheet);
    const full = await fetchFullSheet(sheet.id);
    if (full) setDetailSheet(full);
    setDetailLoading(false);
  };

  const handleOpenCorrectionModal = async (sheet: GradeSheetRecord) => {
    setCorrectionError(null);
    setCorrectionReason('');
    setCorrectionRawMark('');
    setCorrectionStudentId('');
    const full = sheet.rows ? sheet : await fetchFullSheet(sheet.id);
    if (full) {
      setCorrectionSheet(full);
      if (full.rows && full.rows.length > 0) {
        const first = full.rows[0];
        setCorrectionStudentId(first.studentId);
        setCorrectionRawMark(String(first.rawMark));
      }
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifySheet) return;
    setSubmittingVerify(true);
    try {
      await apiPost(`/api/v1/grading/sheets/${verifySheet.id}/verify`, {
        decision: verifyDecision,
        comment: verifyComment.trim() || undefined,
      });
      toast.success(
        verifyDecision === 'verified' ? 'Grade sheet verified' : 'Returned for changes',
        'Verification record has been saved to the audit trail.',
      );
      setVerifySheet(null);
      setVerifyComment('');
      await loadQueue();
    } catch (err) {
      toast.error(
        'Verification failed',
        err instanceof ApiError ? err.message : 'Unable to record verification.',
      );
    } finally {
      setSubmittingVerify(false);
    }
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveSheet) return;
    setSubmittingApprove(true);
    try {
      await apiPost(`/api/v1/grading/sheets/${approveSheet.id}/approve`, {
        decision: 'approved',
        comment: approveComment.trim() || undefined,
      });
      toast.success(
        'Grade sheet approved & locked',
        'This grade sheet is now permanently locked. Further edits require a versioned correction.',
      );
      setApproveSheet(null);
      setApproveComment('');
      await loadQueue();
    } catch (err) {
      toast.error(
        'Approval failed',
        err instanceof ApiError ? err.message : 'Unable to approve and lock this grade sheet.',
      );
    } finally {
      setSubmittingApprove(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionSheet) return;

    const trimmedReason = correctionReason.trim();
    if (!trimmedReason) {
      setCorrectionError('A mandatory reason is required for post-lock grade corrections.');
      return;
    }
    if (!correctionStudentId) {
      setCorrectionError('Select the student record to correct.');
      return;
    }
    const numericMark = Number(correctionRawMark);
    if (
      correctionRawMark.trim() === '' ||
      Number.isNaN(numericMark) ||
      numericMark < 0 ||
      numericMark > 100
    ) {
      setCorrectionError('Enter a valid raw mark between 0 and 100.');
      return;
    }

    setCorrectionError(null);
    setSubmittingCorrection(true);
    try {
      await apiPost(`/api/v1/grading/sheets/${correctionSheet.id}/corrections`, {
        studentId: correctionStudentId,
        rawMark: numericMark,
        reason: trimmedReason,
      });
      toast.success(
        'Versioned correction recorded',
        'A new grade sheet row version has been created with your audit reason.',
      );
      setCorrectionSheet(null);
      await loadQueue();
    } catch (err) {
      setCorrectionError(
        err instanceof ApiError
          ? err.message
          : 'Unable to apply post-lock correction.',
      );
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const submittedCount = sheets.filter((s) => s.status === 'submitted').length;
  const verifiedCount = sheets.filter((s) => s.status === 'verified').length;
  const lockedCount = sheets.filter(
    (s) => s.status === 'approved' || s.status === 'locked',
  ).length;

  const columns = React.useMemo<ColumnDef<GradeSheetRecord, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course offering',
        cell: ({ row }) => {
          const course = row.original.courseOffering?.course;
          const sem = row.original.courseOffering?.semester;
          return (
            <div>
              <p className="font-medium text-ink-primary">
                {course ? `${course.code} — ${course.title}` : row.original.courseOfferingId}
              </p>
              {sem && (
                <p className="text-[12px] text-ink-secondary">
                  {sem.academicYear?.yearLabel ? `${sem.academicYear.yearLabel} · ` : ''}
                  Semester {sem.semesterNumber}
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: 'version',
        header: 'Version',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium text-ink-primary">
            v{row.original.versionNo}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'updatedAt',
        header: 'Updated',
        cell: ({ row }) => (
          <span className="text-[13px] text-ink-secondary">
            {formatDateTime(row.original.updatedAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const sheet = row.original;
          const isSubmitted = sheet.status === 'submitted';
          const isVerified = sheet.status === 'verified';
          const isLocked = sheet.status === 'approved' || sheet.status === 'locked';

          return (
            <div className="flex flex-wrap justify-end gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleOpenDetails(sheet)}
                aria-label="Inspect grade sheet"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Inspect
              </Button>
              {canVerify && isSubmitted && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setVerifyDecision('verified');
                    setVerifyComment('');
                    setVerifySheet(sheet);
                  }}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Verify
                </Button>
              )}
              {canApprove && (isVerified || isSubmitted) && (
                <Button
                  size="sm"
                  onClick={() => {
                    setApproveComment('');
                    setApproveSheet(sheet);
                  }}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Approve &amp; lock
                </Button>
              )}
              {canCorrect && isLocked && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenCorrectionModal(sheet)}
                >
                  <FileWarning className="h-4 w-4" aria-hidden="true" />
                  Correct
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [canVerify, canApprove, canCorrect],
  );

  return (
    <div>
      <PageHeader
        title="Grade verification & approval"
        description="Verify submitted grade sheets, issue final Head of Examinations lock approval, and record audited post-lock corrections."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total sheets"
          value={formatCount(total)}
          icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Awaiting verification"
          value={formatCount(submittedCount)}
          detail="HoD / Internal Examiner"
          icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Verified"
          value={formatCount(verifiedCount)}
          detail="Ready for HoE lock"
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Approved & locked"
          value={formatCount(lockedCount)}
          detail="Versioned corrections only"
          icon={<Lock className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <Card className="mb-4">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full sm:w-64">
            <SelectField
              label="Queue filter"
              value={filterStatus}
              onValueChange={(val) => {
                setFilterStatus(val);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All statuses' },
                { value: 'submitted', label: 'Submitted (needs verification)' },
                { value: 'verified', label: 'Verified (needs HoE lock)' },
                { value: 'approved', label: 'Approved' },
                { value: 'locked', label: 'Locked' },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={sheets}
        total={total}
        page={page}
        pageSize={25}
        onPageChange={setPage}
        isLoading={loading}
        error={error}
        onRetry={loadQueue}
        emptyTitle="No grade sheets in queue"
        emptyDescription="Submitted grade sheets will appear here for verification and approval."
      />

      {/* Inspect Grade Sheet Modal */}
      <Dialog open={Boolean(detailSheet)} onOpenChange={(open) => !open && setDetailSheet(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {detailSheet?.courseOffering?.course
                ? `${detailSheet.courseOffering.course.code} — ${detailSheet.courseOffering.course.title}`
                : 'Grade sheet inspection'}
            </DialogTitle>
            <DialogDescription>
              Version v{detailSheet?.versionNo} · Review student marks, verification decisions, and
              post-lock correction history.
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="py-8 text-center text-[13px] text-ink-secondary">
              Loading grade sheet audit trail...
            </div>
          ) : (
            detailSheet && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={detailSheet.status} />
                  <Badge variant="neutral">v{detailSheet.versionNo}</Badge>
                  {detailSheet.lockedAt && (
                    <span className="text-[12px] text-ink-secondary">
                      Locked {formatDateTime(detailSheet.lockedAt)}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-[14px] font-semibold text-ink-primary">
                    Student marks ({detailSheet.rows?.length ?? 0})
                  </h3>
                  {detailSheet.rows && detailSheet.rows.length > 0 ? (
                    <div className="max-h-60 overflow-y-auto rounded-card border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Reg. no.</TableHead>
                            <TableHead>Student</TableHead>
                            <TableHead className="text-right">Mark</TableHead>
                            <TableHead>Grade</TableHead>
                            <TableHead className="text-right">Points</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detailSheet.rows.map((r) => (
                            <TableRow key={r.id ?? r.studentId}>
                              <TableCell className="tabular-nums font-medium">
                                {r.student?.registrationNo ?? r.studentId}
                              </TableCell>
                              <TableCell>{r.student?.user?.fullName ?? '—'}</TableCell>
                              <TableCell className="text-right tabular-nums">{r.rawMark}</TableCell>
                              <TableCell>
                                <Badge variant="verified">{r.gradeLetter}</Badge>
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {Number(r.gradePoints).toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <p className="text-[13px] text-ink-secondary">No rows recorded.</p>
                  )}
                </div>

                {(detailSheet.verifications?.length ?? 0) > 0 && (
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-[14px] font-semibold text-ink-primary">
                      <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                      Verification log
                    </h3>
                    <ul className="space-y-2">
                      {detailSheet.verifications!.map((v) => (
                        <li
                          key={v.id}
                          className="rounded-control border border-border bg-surface/60 px-3 py-2 text-[13px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-ink-primary">
                              {v.verifier?.fullName ?? 'Verifier'} · {v.decision}
                            </span>
                            <span className="text-[12px] text-ink-secondary">
                              {formatDateTime(v.createdAt)}
                            </span>
                          </div>
                          {v.comment && (
                            <p className="mt-1 text-ink-secondary">{v.comment}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(detailSheet.corrections?.length ?? 0) > 0 && (
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-[14px] font-semibold text-ink-primary">
                      <History className="h-4 w-4 text-status-review" aria-hidden="true" />
                      Post-lock corrections
                    </h3>
                    <ul className="space-y-2">
                      {detailSheet.corrections!.map((c) => (
                        <li
                          key={c.id}
                          className="rounded-control border border-status-review-border bg-status-review-bg/30 px-3 py-2 text-[13px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-ink-primary">
                              v{c.fromVersionNo} → v{c.toVersionNo}
                            </span>
                            <span className="text-[12px] text-ink-secondary">
                              {formatDateTime(c.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-ink-primary">Reason: {c.reason}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailSheet(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* HoD / Internal Examiner Verify Modal */}
      <Dialog open={Boolean(verifySheet)} onOpenChange={(open) => !open && setVerifySheet(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verify grade sheet</DialogTitle>
            <DialogDescription>
              Record HoD / Internal Examiner verification for{' '}
              {verifySheet?.courseOffering?.course?.code ?? 'this course'} (v
              {verifySheet?.versionNo}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <SelectField
              label="Verification decision"
              required
              value={verifyDecision}
              onValueChange={(val) =>
                setVerifyDecision(val as 'verified' | 'changes_requested')
              }
              options={[
                { value: 'verified', label: 'Verified — forward to HoE' },
                { value: 'changes_requested', label: 'Return for changes' },
              ]}
            />
            <Input
              label="Verification comment"
              placeholder="Optional notes for the Head of Examinations or lecturer..."
              value={verifyComment}
              onChange={(e) => setVerifyComment(e.target.value)}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setVerifySheet(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={submittingVerify} loadingText="Saving...">
                Record verification
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* HoE Approve & Lock Modal */}
      <Dialog open={Boolean(approveSheet)} onOpenChange={(open) => !open && setApproveSheet(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve &amp; lock grade sheet</DialogTitle>
            <DialogDescription>
              Approving permanently locks grade sheet v{approveSheet?.versionNo}. Subsequent
              changes can only be made via an audited post-lock correction.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleApproveSubmit} className="space-y-4">
            <Input
              label="Approval comment"
              placeholder="Optional HoE approval remarks..."
              value={approveComment}
              onChange={(e) => setApproveComment(e.target.value)}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setApproveSheet(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={submittingApprove} loadingText="Locking...">
                <Lock className="h-4 w-4" aria-hidden="true" />
                Approve &amp; lock
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Post-Lock Versioned Correction Modal */}
      <Dialog
        open={Boolean(correctionSheet)}
        onOpenChange={(open) => !open && setCorrectionSheet(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Post-lock versioned correction</DialogTitle>
            <DialogDescription>
              Creates a new versioned grade sheet row for{' '}
              {correctionSheet?.courseOffering?.course?.code ?? 'this course'}. A mandatory reason
              is logged permanently.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCorrectionSubmit} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-control border border-status-review-border bg-status-review-bg/40 p-3 text-[12px] text-ink-primary">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-review" aria-hidden="true" />
              <span>
                This grade sheet is locked. Submitting a correction creates a new immutable version
                and preserves the original mark in the audit history.
              </span>
            </div>

            <SelectField
              label="Student"
              required
              value={correctionStudentId}
              onValueChange={(val) => {
                setCorrectionStudentId(val);
                const found = correctionSheet?.rows?.find((r) => r.studentId === val);
                if (found) setCorrectionRawMark(String(found.rawMark));
              }}
              placeholder="Select student..."
              options={(correctionSheet?.rows ?? []).map((r) => ({
                value: r.studentId,
                label: `${r.student?.registrationNo ?? r.studentId} — ${r.student?.user?.fullName ?? 'Student'} (current: ${r.rawMark})`,
              }))}
            />

            <Input
              label="Corrected raw mark (0–100)"
              required
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={correctionRawMark}
              onChange={(e) => setCorrectionRawMark(e.target.value)}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="correction-reason"
                className="block text-[13px] font-medium text-ink-primary"
              >
                Mandatory correction reason
                <span className="ml-0.5 text-status-rejected" aria-hidden="true">
                  *
                </span>
              </label>
              <textarea
                id="correction-reason"
                required
                rows={3}
                placeholder="State the approved re-scrutiny or clerical correction reference..."
                value={correctionReason}
                onChange={(e) => {
                  setCorrectionReason(e.target.value);
                  if (correctionError) setCorrectionError(null);
                }}
                className="w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[14px] text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
              />
            </div>

            {correctionError && (
              <p role="alert" className="text-[12px] text-status-rejected">
                {correctionError}
              </p>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setCorrectionSheet(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                isLoading={submittingCorrection}
                loadingText="Applying..."
              >
                Apply correction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
