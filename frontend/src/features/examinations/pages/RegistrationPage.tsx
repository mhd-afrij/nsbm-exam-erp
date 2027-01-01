import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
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
import { formatCount, formatDateTime, formatPercent } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, MetricCard } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';

interface EligibilityEntry {
  examScheduleId: string;
  eligible: boolean;
  reasons: string[];
  attendancePercent: number;
  minimumAttendancePercent: number;
  examSchedule: {
    id: string;
    startsAt: string;
    endsAt: string;
    status: string;
    examSession?: { id: string; name: string };
    courseOffering?: {
      course?: { id: string; code: string; title: string; credits?: number };
    };
  };
  registration?: {
    id: string;
    status: string;
    registeredAt: string;
  };
}

interface EligibilityResponse {
  studentId: string;
  minimumAttendancePercent: number;
  eligible: EligibilityEntry[];
  ineligible: EligibilityEntry[];
  registered: EligibilityEntry[];
}

interface RegistrationRecord {
  id: string;
  examScheduleId: string;
  studentId: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | string;
  registeredAt: string;
  student?: {
    id: string;
    registrationNo: string;
    user?: { id: string; fullName: string; email: string };
  };
  examSchedule?: {
    id: string;
    startsAt: string;
    endsAt: string;
    examSession?: { id: string; name: string };
    courseOffering?: {
      course?: { id: string; code: string; title: string };
    };
  };
  admissionCards?: Array<{ id: string; fileKey: string; issuedAt: string }>;
}

interface AdmissionCardResponse {
  id: string;
  cardNumber: string;
  verificationHash: string;
  issuedAt: string;
  printableSummary: {
    cardNumber: string;
    verificationHash: string;
    issuedAt: string;
    student: {
      id: string;
      registrationNo: string;
      fullName: string;
      email: string;
      programme?: { name: string; code: string } | null;
    };
    exam: {
      examScheduleId: string;
      sessionName: string;
      courseCode: string;
      courseTitle: string;
      startsAt: string;
      endsAt: string;
    };
    seating: {
      hallName: string;
      building: string;
      seatNo: string;
    } | null;
  };
}

interface ScheduleOption {
  id: string;
  startsAt: string;
  status: string;
  courseOffering?: {
    course?: { code: string; title: string };
  };
  examSession?: { name: string };
}

interface SeatingRow {
  id: string;
  seatNo: string;
  hall?: { id: string; name: string; building: string; capacity?: number };
  student?: {
    id: string;
    registrationNo: string;
    user?: { fullName: string; email?: string };
  };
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

export function RegistrationPage() {
  const { hasAnyPermission, hasRole } = useAuth();
  const isOfficer =
    hasRole('SUPER_ADMIN') ||
    hasAnyPermission([PERMISSIONS.REGISTRATION_APPROVE, PERMISSIONS.HALL_ALLOCATE]);

  const [admissionCardRegId, setAdmissionCardRegId] = React.useState<string | null>(null);

  return (
    <div>
      <PageHeader
        title="Exam registration"
        description={
          isOfficer
            ? 'Review student exam registrations, issue admission cards, and allocate examination hall seating.'
            : 'Check your exam eligibility, register for upcoming examinations, and download admission cards.'
        }
      />

      {isOfficer ? (
        <OfficerRegistrationView onOpenAdmissionCard={setAdmissionCardRegId} />
      ) : (
        <StudentRegistrationView onOpenAdmissionCard={setAdmissionCardRegId} />
      )}

      <AdmissionCardModal
        registrationId={admissionCardRegId}
        onClose={() => setAdmissionCardRegId(null)}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Student View                                                               */
/* -------------------------------------------------------------------------- */

function StudentRegistrationView({
  onOpenAdmissionCard,
}: {
  onOpenAdmissionCard: (registrationId: string) => void;
}) {
  const toast = useToast();
  const [tab, setTab] = React.useState<'eligible' | 'registered' | 'ineligible'>('eligible');
  const [data, setData] = React.useState<EligibilityResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [registeringId, setRegisteringId] = React.useState<string | null>(null);

  const loadEligibility = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiGet<EligibilityResponse>('/api/v1/registrations/eligibility');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load exam eligibility.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadEligibility();
  }, [loadEligibility]);

  const handleRegister = async (entry: EligibilityEntry) => {
    setRegisteringId(entry.examScheduleId);
    try {
      await apiPost('/api/v1/registrations', { examScheduleId: entry.examScheduleId });
      const code = entry.examSchedule.courseOffering?.course?.code ?? 'Exam';
      toast.success('Registration submitted', `Your registration for ${code} is pending approval.`);
      await loadEligibility();
      setTab('registered');
    } catch (err) {
      toast.error(
        'Registration failed',
        err instanceof ApiError ? err.message : 'Could not submit exam registration.',
      );
    } finally {
      setRegisteringId(null);
    }
  };

  const eligible = data?.eligible ?? [];
  const registered = data?.registered ?? [];
  const ineligible = data?.ineligible ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          label="Eligible exams"
          value={formatCount(eligible.length)}
          detail="Ready for registration"
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Registered exams"
          value={formatCount(registered.length)}
          detail="Pending or approved"
          icon={<ClipboardCheck className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Minimum attendance"
          value={`${data?.minimumAttendancePercent ?? 75}%`}
          detail={`${formatCount(ineligible.length)} blocked`}
          icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      {error ? (
        <Card className="p-6 text-center">
          <p className="text-[14px] font-medium text-status-rejected">{error}</p>
          <Button className="mt-3" variant="outline" size="sm" onClick={() => void loadEligibility()}>
            Retry
          </Button>
        </Card>
      ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="eligible">Eligible ({eligible.length})</TabsTrigger>
            <TabsTrigger value="registered">Registered ({registered.length})</TabsTrigger>
            <TabsTrigger value="ineligible">Ineligible ({ineligible.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="eligible">
            <StudentExamList
              items={eligible}
              isLoading={isLoading}
              emptyText="No eligible exams available for registration right now."
              renderAction={(entry) => (
                <Button
                  size="sm"
                  isLoading={registeringId === entry.examScheduleId}
                  loadingText="Registering..."
                  onClick={() => void handleRegister(entry)}
                >
                  Register
                </Button>
              )}
            />
          </TabsContent>

          <TabsContent value="registered">
            <StudentExamList
              items={registered}
              isLoading={isLoading}
              emptyText="You have not registered for any examinations yet."
              renderAction={(entry) => {
                const reg = entry.registration;
                if (!reg) return null;
                return (
                  <div className="flex items-center gap-2">
                    <StatusBadge status={reg.status} />
                    {reg.status === 'approved' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenAdmissionCard(reg.id)}
                      >
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                        Admission card
                      </Button>
                    )}
                  </div>
                );
              }}
            />
          </TabsContent>

          <TabsContent value="ineligible">
            <StudentExamList
              items={ineligible}
              isLoading={isLoading}
              emptyText="No ineligible examinations found."
              showReasons
              renderAction={(entry) => (
                <Badge variant="rejected">
                  Attendance {formatPercent(entry.attendancePercent)}
                </Badge>
              )}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function StudentExamList({
  items,
  isLoading,
  emptyText,
  showReasons = false,
  renderAction,
}: {
  items: EligibilityEntry[];
  isLoading: boolean;
  emptyText: string;
  showReasons?: boolean;
  renderAction: (entry: EligibilityEntry) => React.ReactNode;
}) {
  if (isLoading) {
    return (
      <Card className="p-6 text-center text-[13px] text-ink-secondary">
        Loading examination eligibility...
      </Card>
    );
  }
  if (items.length === 0) {
    return (
      <Card className="p-6 text-center text-[13px] text-ink-secondary">{emptyText}</Card>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((entry) => {
        const course = entry.examSchedule.courseOffering?.course;
        return (
          <Card key={entry.examScheduleId} className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-semibold text-ink-primary">
                    {course ? `${course.code} — ${course.title}` : entry.examScheduleId}
                  </span>
                  <StatusBadge status={entry.examSchedule.status} />
                </div>
                <p className="text-[13px] text-ink-secondary">
                  {entry.examSchedule.examSession?.name ?? 'Exam session'} ·{' '}
                  <span className="tabular-nums">{formatDateTime(entry.examSchedule.startsAt)}</span>
                </p>
                {showReasons && entry.reasons.length > 0 && (
                  <ul className="mt-1 list-disc pl-5 text-[12px] text-status-rejected">
                    {entry.reasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="shrink-0">{renderAction(entry)}</div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Officer View                                                               */
/* -------------------------------------------------------------------------- */

function OfficerRegistrationView({
  onOpenAdmissionCard,
}: {
  onOpenAdmissionCard: (registrationId: string) => void;
}) {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canApprove = hasPermission(PERMISSIONS.REGISTRATION_APPROVE);

  const [tab, setTab] = React.useState<'queue' | 'seating'>('queue');
  const [statusFilter, setStatusFilter] = React.useState<string>('pending');
  const [scheduleFilter, setScheduleFilter] = React.useState<string>('');
  const [page, setPage] = React.useState(1);

  const [registrations, setRegistrations] = React.useState<RegistrationRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [schedules, setSchedules] = React.useState<ScheduleOption[]>([]);
  const [rejectTarget, setRejectTarget] = React.useState<RegistrationRecord | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');
  const [processingId, setProcessingId] = React.useState<string | null>(null);

  // Seating tab state
  const [seatingScheduleId, setSeatingScheduleId] = React.useState('');
  const [includePending, setIncludePending] = React.useState(false);
  const [seatingRows, setSeatingRows] = React.useState<SeatingRow[]>([]);
  const [seatingLoading, setSeatingLoading] = React.useState(false);
  const [allocating, setAllocating] = React.useState(false);

  React.useEffect(() => {
    apiGet<PaginatedResponse<ScheduleOption> | { data: ScheduleOption[] }>(
      '/api/v1/exam-schedules?page=1&pageSize=100',
    )
      .then((res) => {
        const items = normalizeList(res).items;
        setSchedules(items);
        if (items[0]) setSeatingScheduleId(items[0].id);
      })
      .catch(() => {});
  }, []);

  const loadRegistrations = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        scheduleId: scheduleFilter || undefined,
      });
      const res = await apiGet<PaginatedResponse<RegistrationRecord> | { data: RegistrationRecord[] }>(
        `/api/v1/registrations${qs}`,
      );
      const norm = normalizeList(res);
      setRegistrations(norm.items);
      setTotal(norm.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load registrations.');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, scheduleFilter]);

  React.useEffect(() => {
    if (tab === 'queue') {
      void loadRegistrations();
    }
  }, [tab, loadRegistrations]);

  const loadSeating = React.useCallback(
    async (scheduleId: string) => {
      if (!scheduleId) {
        setSeatingRows([]);
        return;
      }
      setSeatingLoading(true);
      try {
        const res = await apiGet<{ allocations: SeatingRow[] }>(`/api/v1/seating/${scheduleId}`);
        setSeatingRows(res.allocations ?? []);
      } catch (err) {
        toast.error(
          'Could not load seating',
          err instanceof Error ? err.message : 'Unable to fetch seating allocations.',
        );
      } finally {
        setSeatingLoading(false);
      }
    },
    [toast],
  );

  React.useEffect(() => {
    if (tab === 'seating' && seatingScheduleId) {
      void loadSeating(seatingScheduleId);
    }
  }, [tab, seatingScheduleId, loadSeating]);

  const handleApprove = React.useCallback(
    async (reg: RegistrationRecord) => {
      setProcessingId(reg.id);
      try {
        await apiPost(`/api/v1/registrations/${reg.id}/approve`);
        toast.success(
          'Registration approved',
          `Admission card generated for ${reg.student?.registrationNo ?? 'student'}.`,
        );
        await loadRegistrations();
      } catch (err) {
        toast.error(
          'Approval failed',
          err instanceof Error ? err.message : 'Could not approve registration.',
        );
      } finally {
        setProcessingId(null);
      }
    },
    [loadRegistrations, toast],
  );

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      await apiPost(`/api/v1/registrations/${rejectTarget.id}/reject`, {
        reason: rejectReason.trim() || undefined,
      });
      toast.success('Registration rejected', 'The student registration was rejected.');
      setRejectTarget(null);
      setRejectReason('');
      await loadRegistrations();
    } catch (err) {
      toast.error(
        'Rejection failed',
        err instanceof Error ? err.message : 'Could not reject registration.',
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleAllocateSeats = async () => {
    if (!seatingScheduleId) {
      toast.error('Select a schedule', 'Choose an exam schedule before allocating seats.');
      return;
    }
    setAllocating(true);
    try {
      const res = await apiPost<{ allocatedCount: number }>('/api/v1/seating/allocate', {
        examScheduleId: seatingScheduleId,
        includePending,
      });
      toast.success(
        'Seating allocated',
        `Assigned ${formatCount(res.allocatedCount)} seat(s) across allocated halls.`,
      );
      await loadSeating(seatingScheduleId);
    } catch (err) {
      toast.error(
        'Seating allocation failed',
        err instanceof ApiError ? err.message : 'Unable to allocate seats.',
      );
    } finally {
      setAllocating(false);
    }
  };

  const queueColumns = React.useMemo<ColumnDef<RegistrationRecord, unknown>[]>(
    () => [
      {
        id: 'student',
        header: 'Student',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-ink-primary">
              {row.original.student?.user?.fullName ?? 'Student'}
            </p>
            <p className="tabular-nums text-[12px] text-ink-secondary">
              {row.original.student?.registrationNo ?? row.original.studentId}
            </p>
          </div>
        ),
      },
      {
        id: 'exam',
        header: 'Examination',
        cell: ({ row }) => {
          const course = row.original.examSchedule?.courseOffering?.course;
          return (
            <div>
              <p className="font-medium text-ink-primary">
                {course ? `${course.code} — ${course.title}` : row.original.examScheduleId}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {row.original.examSchedule?.examSession?.name ?? ''}{' '}
                {row.original.examSchedule?.startsAt
                  ? `· ${formatDateTime(row.original.examSchedule.startsAt)}`
                  : ''}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: 'registeredAt',
        header: 'Registered',
        cell: ({ row }) => (
          <span className="tabular-nums text-ink-secondary">
            {formatDateTime(row.original.registeredAt)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => {
          const reg = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              {canApprove && reg.status === 'pending' && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={processingId === reg.id}
                    onClick={() => void handleApprove(reg)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={processingId === reg.id}
                    onClick={() => {
                      setRejectTarget(reg);
                      setRejectReason('');
                    }}
                  >
                    <XCircle className="h-3.5 w-3.5 text-status-rejected" aria-hidden="true" />
                    Reject
                  </Button>
                </>
              )}
              {reg.status === 'approved' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenAdmissionCard(reg.id)}
                >
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  Admission card
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [canApprove, processingId, onOpenAdmissionCard, handleApprove],
  );

  const seatingColumns = React.useMemo<ColumnDef<SeatingRow, unknown>[]>(
    () => [
      {
        accessorKey: 'seatNo',
        header: 'Seat no.',
        cell: ({ row }) => (
          <span className="tabular-nums font-semibold text-brand-primary">
            {row.original.seatNo}
          </span>
        ),
      },
      {
        id: 'hall',
        header: 'Hall & building',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-ink-primary">{row.original.hall?.name ?? '—'}</p>
            <p className="text-[12px] text-ink-secondary">{row.original.hall?.building ?? ''}</p>
          </div>
        ),
      },
      {
        id: 'regNo',
        header: 'Registration no.',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium text-ink-primary">
            {row.original.student?.registrationNo ?? '—'}
          </span>
        ),
      },
      {
        id: 'studentName',
        header: 'Student name',
        cell: ({ row }) => (
          <span className="text-ink-secondary">
            {row.original.student?.user?.fullName ?? '—'}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'queue' | 'seating')}>
        <TabsList>
          <TabsTrigger value="queue">Registrations queue</TabsTrigger>
          <TabsTrigger value="seating">Seating allocation</TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="space-y-4">
          <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Registration status"
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: 'pending', label: 'Pending review' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'all', label: 'All statuses' },
                ]}
              />
              <SelectField
                label="Exam schedule"
                value={scheduleFilter || 'all'}
                onValueChange={(v) => {
                  setScheduleFilter(v === 'all' ? '' : v);
                  setPage(1);
                }}
                options={[
                  { value: 'all', label: 'All exam schedules' },
                  ...schedules.map((s) => ({
                    value: s.id,
                    label: s.courseOffering?.course
                      ? `${s.courseOffering.course.code} — ${formatDateTime(s.startsAt)}`
                      : s.id,
                  })),
                ]}
              />
            </div>
          </Card>

          <DataTable
            columns={queueColumns}
            data={registrations}
            total={total}
            page={page}
            pageSize={25}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={loadRegistrations}
            getRowId={(r) => r.id}
            emptyTitle="No registrations in this view"
            emptyDescription="Switch the status or schedule filter to view other registrations."
          />
        </TabsContent>

        <TabsContent value="seating" className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex-1">
                <SelectField
                  label="Exam schedule"
                  value={seatingScheduleId}
                  onValueChange={setSeatingScheduleId}
                  options={schedules.map((s) => ({
                    value: s.id,
                    label: s.courseOffering?.course
                      ? `${s.courseOffering.course.code} — ${s.courseOffering.course.title} (${formatDateTime(s.startsAt)})`
                      : s.id,
                  }))}
                  placeholder="Select exam schedule"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={includePending}
                    onChange={(e) => setIncludePending(e.target.checked)}
                    className="h-4 w-4 rounded border-border-strong text-brand-primary focus:ring-focus"
                  />
                  Include pending
                </label>
                <Button
                  variant="outline"
                  onClick={() => void loadSeating(seatingScheduleId)}
                  disabled={!seatingScheduleId || seatingLoading}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Refresh
                </Button>
                <Button
                  onClick={handleAllocateSeats}
                  isLoading={allocating}
                  loadingText="Allocating..."
                  disabled={!seatingScheduleId}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Auto-allocate seats
                </Button>
              </div>
            </div>
          </Card>

          <DataTable
            columns={seatingColumns}
            data={seatingRows}
            total={seatingRows.length}
            page={1}
            pageSize={100}
            onPageChange={() => {}}
            isLoading={seatingLoading}
            getRowId={(r) => r.id}
            emptyTitle="No seats allocated yet"
            emptyDescription="Click Auto-allocate seats to assign registered candidates across the schedule's hall allocations."
          />
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject exam registration</DialogTitle>
            <DialogDescription>
              Provide an optional reason for rejecting{' '}
              {rejectTarget?.student?.user?.fullName ?? 'this student'}&apos;s registration.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReject} className="space-y-4">
            <Input
              label="Rejection reason"
              placeholder="e.g. Attendance requirement not met"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                isLoading={Boolean(processingId)}
                loadingText="Rejecting..."
              >
                Reject registration
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Admission Card Preview Modal                                               */
/* -------------------------------------------------------------------------- */

function AdmissionCardModal({
  registrationId,
  onClose,
}: {
  registrationId: string | null;
  onClose: () => void;
}) {
  const [card, setCard] = React.useState<AdmissionCardResponse | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!registrationId) {
      setCard(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    apiGet<AdmissionCardResponse>(`/api/v1/admission-cards/${registrationId}`)
      .then(setCard)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Unable to load admission card.'),
      )
      .finally(() => setLoading(false));
  }, [registrationId]);

  const summary = card?.printableSummary;

  return (
    <Dialog open={Boolean(registrationId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Examination admission card</DialogTitle>
          <DialogDescription>
            Present this card and a valid student ID at the examination hall.
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <p className="py-6 text-center text-[13px] text-ink-secondary">
            Loading admission card...
          </p>
        )}

        {error && (
          <p className="py-6 text-center text-[13px] text-status-rejected">{error}</p>
        )}

        {summary && (
          <div className="space-y-4 rounded-card border border-border bg-surface/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
              <div>
                <p className="text-[12px] font-medium text-ink-secondary">NSBM Green University</p>
                <p className="text-[16px] font-semibold text-ink-primary">
                  {summary.exam.sessionName}
                </p>
              </div>
              <Badge variant="verified">{summary.cardNumber}</Badge>
            </div>

            <div className="grid gap-3 text-[13px] sm:grid-cols-2">
              <div>
                <p className="text-[12px] text-ink-secondary">Candidate</p>
                <p className="font-semibold text-ink-primary">{summary.student.fullName}</p>
                <p className="tabular-nums text-ink-secondary">
                  {summary.student.registrationNo}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-ink-secondary">Programme</p>
                <p className="font-medium text-ink-primary">
                  {summary.student.programme?.name ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-ink-secondary">Examination</p>
                <p className="font-semibold text-ink-primary">
                  {summary.exam.courseCode} — {summary.exam.courseTitle}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-ink-secondary">Schedule</p>
                <p className="tabular-nums text-ink-primary">
                  {formatDateTime(summary.exam.startsAt)}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[12px] text-ink-secondary">Hall &amp; seat allocation</p>
                {summary.seating ? (
                  <p className="font-semibold text-brand-primary">
                    {summary.seating.hallName} ({summary.seating.building}) · Seat{' '}
                    {summary.seating.seatNo}
                  </p>
                ) : (
                  <p className="text-ink-secondary">Seat allocation pending</p>
                )}
              </div>
            </div>

            <div className="border-t border-border pt-2 text-[11px] text-ink-muted">
              <p className="truncate">Verification hash: {summary.verificationHash}</p>
              <p className="tabular-nums">Issued: {formatDateTime(summary.issuedAt)}</p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          {summary && (
            <Button type="button" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print card
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
