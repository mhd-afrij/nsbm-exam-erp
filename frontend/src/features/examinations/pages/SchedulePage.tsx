import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { PERMISSIONS } from '@nsbm/shared';
import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  buildQuery,
  type PaginatedResponse,
} from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatCount, formatDate, formatDateTime } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';

interface ExamSessionRecord {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'draft' | 'open' | 'closed' | string;
  _count?: {
    examSchedules?: number;
  };
}

interface HallAllocationRecord {
  id?: string;
  hallId: string;
  allocatedCapacity: number;
  startsAt?: string;
  endsAt?: string;
  hall?: {
    id: string;
    name: string;
    building: string;
    capacity: number;
  };
}

interface ExamScheduleRecord {
  id: string;
  examSessionId: string;
  courseOfferingId: string;
  startsAt: string;
  endsAt: string;
  status: 'draft' | 'scheduled' | 'approved' | 'published' | 'completed' | 'cancelled' | string;
  examSession?: {
    id: string;
    name: string;
    status: string;
  };
  courseOffering?: {
    id: string;
    course?: {
      id: string;
      code: string;
      title: string;
    };
    semester?: {
      id: string;
      semesterNumber: number;
      academicYear?: { yearLabel: string };
    };
    _count?: {
      enrollments?: number;
    };
  };
  hallAllocations?: HallAllocationRecord[];
  _count?: {
    examRegistrations?: number;
  };
}

interface CourseOfferingOption {
  id: string;
  courseCode?: string;
  courseTitle?: string;
  semesterLabel?: string;
  course?: {
    code: string;
    title: string;
  };
}

interface HallOption {
  id: string;
  name: string;
  building: string;
  capacity: number;
}

interface ConflictCheckResult {
  hasConflicts: boolean;
  hallOverlaps: Array<{
    hallId: string;
    hallName: string;
    building: string;
    conflictingScheduleId: string;
    conflictingCourseCode: string;
    conflictingCourseTitle: string;
    startsAt: string;
    endsAt: string;
  }>;
  studentClashes: Array<{
    conflictingScheduleId: string;
    courseOfferingId: string;
    courseCode: string;
    courseTitle: string;
    startsAt: string;
    endsAt: string;
    affectedStudentCount: number;
  }>;
  capacityCheck: {
    enrolledCount: number;
    totalAllocatedCapacity: number;
    sufficient: boolean;
    shortfall: number;
    hallCapacityExceeded: Array<{
      hallId: string;
      hallName: string;
      hallCapacity: number;
      allocatedCapacity: number;
    }>;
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

function toLocalDatetimeInput(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SchedulePage() {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canCreate = hasPermission(PERMISSIONS.SCHEDULE_CREATE);
  const canApprove = hasPermission(PERMISSIONS.SCHEDULE_APPROVE);

  const [tab, setTab] = React.useState<'schedules' | 'sessions'>('schedules');
  const [search, setSearch] = React.useState('');
  const [sessionFilter, setSessionFilter] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [sessions, setSessions] = React.useState<ExamSessionRecord[]>([]);
  const [sessionsTotal, setSessionsTotal] = React.useState(0);
  const [schedules, setSchedules] = React.useState<ExamScheduleRecord[]>([]);
  const [schedulesTotal, setSchedulesTotal] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Reference data for modals
  const [allSessions, setAllSessions] = React.useState<ExamSessionRecord[]>([]);
  const [offerings, setOfferings] = React.useState<CourseOfferingOption[]>([]);
  const [halls, setHalls] = React.useState<HallOption[]>([]);

  // Modals & action confirmations
  const [sessionModalOpen, setSessionModalOpen] = React.useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = React.useState(false);
  const [editingSchedule, setEditingSchedule] = React.useState<ExamScheduleRecord | null>(null);
  const [confirmAction, setConfirmAction] = React.useState<{
    type: 'approve' | 'publish' | 'delete-schedule';
    schedule: ExamScheduleRecord;
  } | null>(null);
  const [actionLoading, setActionLoading] = React.useState(false);

  const loadReferenceData = React.useCallback(async () => {
    const [sessRes, offRes, hallRes] = await Promise.allSettled([
      apiGet<PaginatedResponse<ExamSessionRecord> | { data: ExamSessionRecord[] }>(
        '/api/v1/exam-sessions?page=1&pageSize=100',
      ),
      apiGet<PaginatedResponse<CourseOfferingOption> | { data: CourseOfferingOption[] }>(
        '/api/v1/course-offerings?page=1&pageSize=100',
      ),
      apiGet<PaginatedResponse<HallOption> | { data: HallOption[] }>(
        '/api/v1/halls?page=1&pageSize=100',
      ),
    ]);
    if (sessRes.status === 'fulfilled') setAllSessions(normalizeList(sessRes.value).items);
    if (offRes.status === 'fulfilled') setOfferings(normalizeList(offRes.value).items);
    if (hallRes.status === 'fulfilled') setHalls(normalizeList(hallRes.value).items);
  }, []);

  React.useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        search: search.trim() || undefined,
        examSessionId: tab === 'schedules' && sessionFilter ? sessionFilter : undefined,
      });

      if (tab === 'sessions') {
        const res = await apiGet<PaginatedResponse<ExamSessionRecord> | { data: ExamSessionRecord[] }>(
          `/api/v1/exam-sessions${qs}`,
        );
        const norm = normalizeList(res);
        setSessions(norm.items);
        setSessionsTotal(norm.total);
      } else {
        const res = await apiGet<PaginatedResponse<ExamScheduleRecord> | { data: ExamScheduleRecord[] }>(
          `/api/v1/exam-schedules${qs}`,
        );
        const norm = normalizeList(res);
        setSchedules(norm.items);
        setSchedulesTotal(norm.total);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scheduling data.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, sessionFilter, tab]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleTransitionSession = React.useCallback(
    async (session: ExamSessionRecord, nextStatus: 'open' | 'closed') => {
      try {
        await apiPost(`/api/v1/exam-sessions/${session.id}/status`, { status: nextStatus });
        toast.success('Session updated', `${session.name} is now ${nextStatus}.`);
        await Promise.all([loadData(), loadReferenceData()]);
      } catch (err) {
        toast.error(
          'Status update failed',
          err instanceof Error ? err.message : 'Could not transition session.',
        );
      }
    },
    [loadData, loadReferenceData, toast],
  );

  const handleConfirmScheduleAction = async () => {
    if (!confirmAction) return;
    setActionLoading(true);
    try {
      const { type, schedule } = confirmAction;
      if (type === 'approve') {
        await apiPost(`/api/v1/exam-schedules/${schedule.id}/approve`);
        toast.success('Schedule approved', 'Head of Examinations approval recorded.');
      } else if (type === 'publish') {
        await apiPost(`/api/v1/exam-schedules/${schedule.id}/publish`);
        toast.success('Schedule published', 'Students can now view and register for this exam.');
      } else {
        await apiDelete(`/api/v1/exam-schedules/${schedule.id}`);
        toast.success('Schedule deleted', 'The exam schedule has been removed.');
      }
      setConfirmAction(null);
      await loadData();
    } catch (err) {
      toast.error(
        'Action failed',
        err instanceof Error ? err.message : 'Unable to complete action.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const sessionColumns = React.useMemo<ColumnDef<ExamSessionRecord, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Session',
        cell: ({ row }) => <span className="font-medium text-ink-primary">{row.original.name}</span>,
      },
      {
        id: 'dates',
        header: 'Window',
        cell: ({ row }) => (
          <span className="text-ink-secondary">
            {formatDate(row.original.startDate)} – {formatDate(row.original.endDate)}
          </span>
        ),
      },
      {
        id: 'schedulesCount',
        header: 'Schedules',
        cell: ({ row }) => (
          <span className="tabular-nums text-ink-secondary">
            {formatCount(row.original._count?.examSchedules ?? 0)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      ...(canCreate
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              cell: ({ row }: { row: { original: ExamSessionRecord } }) => (
                <div className="flex items-center justify-end gap-2">
                  {row.original.status === 'draft' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleTransitionSession(row.original, 'open')}
                    >
                      Open session
                    </Button>
                  )}
                  {row.original.status === 'open' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleTransitionSession(row.original, 'closed')}
                    >
                      Close session
                    </Button>
                  )}
                </div>
              ),
            } satisfies ColumnDef<ExamSessionRecord, unknown>,
          ]
        : []),
    ],
    [canCreate, handleTransitionSession],
  );

  const scheduleColumns = React.useMemo<ColumnDef<ExamScheduleRecord, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course',
        cell: ({ row }) => {
          const course = row.original.courseOffering?.course;
          return (
            <div className="min-w-0">
              <p className="font-medium text-ink-primary">
                {course ? `${course.code} — ${course.title}` : row.original.courseOfferingId}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {row.original.examSession?.name ?? 'Exam session'}
              </p>
            </div>
          );
        },
      },
      {
        id: 'time',
        header: 'Date & time',
        cell: ({ row }) => (
          <div className="text-[13px]">
            <p className="tabular-nums text-ink-primary">{formatDateTime(row.original.startsAt)}</p>
            <p className="tabular-nums text-[12px] text-ink-secondary">
              Ends {formatDateTime(row.original.endsAt)}
            </p>
          </div>
        ),
      },
      {
        id: 'halls',
        header: 'Hall allocations',
        cell: ({ row }) => {
          const allocs = row.original.hallAllocations ?? [];
          if (allocs.length === 0) {
            return <span className="text-[12px] text-status-review">No halls assigned</span>;
          }
          const totalCap = allocs.reduce((s, a) => s + a.allocatedCapacity, 0);
          return (
            <div className="space-y-0.5 text-[12px]">
              <p className="font-medium text-ink-primary">
                {allocs.map((a) => `${a.hall?.name ?? 'Hall'} (${a.allocatedCapacity})`).join(', ')}
              </p>
              <p className="tabular-nums text-ink-secondary">
                {formatCount(totalCap)} seats · {formatCount(row.original.courseOffering?._count?.enrollments ?? 0)} enrolled
              </p>
            </div>
          );
        },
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
          const s = row.original;
          const canApproveThis = canApprove && (s.status === 'draft' || s.status === 'scheduled');
          const canPublishThis = canApprove && s.status === 'approved';
          return (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {canApproveThis && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setConfirmAction({ type: 'approve', schedule: s })}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Approve
                </Button>
              )}
              {canPublishThis && (
                <Button
                  size="sm"
                  onClick={() => setConfirmAction({ type: 'publish', schedule: s })}
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Publish
                </Button>
              )}
              {canCreate && s.status !== 'published' && s.status !== 'completed' && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingSchedule(s);
                      setScheduleModalOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete schedule"
                    onClick={() => setConfirmAction({ type: 'delete-schedule', schedule: s })}
                  >
                    <Trash2 className="h-4 w-4 text-status-rejected" aria-hidden="true" />
                  </Button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [canApprove, canCreate],
  );

  return (
    <div>
      <PageHeader
        title="Exam schedule"
        description="Organize examination sessions, allocate halls, check timetable conflicts, and publish approved schedules."
        action={
          canCreate ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setSessionModalOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                New session
              </Button>
              <Button
                onClick={() => {
                  setEditingSchedule(null);
                  setScheduleModalOpen(true);
                }}
              >
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                Create schedule
              </Button>
            </div>
          ) : undefined
        }
      />

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as 'schedules' | 'sessions');
          setPage(1);
        }}
      >
        <TabsList>
          <TabsTrigger value="schedules">Exam schedules</TabsTrigger>
          <TabsTrigger value="sessions">Exam sessions</TabsTrigger>
        </TabsList>

        <Card className="my-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                aria-label="Search schedules or sessions"
                placeholder={
                  tab === 'schedules'
                    ? 'Search by course code or title...'
                    : 'Search exam sessions...'
                }
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
            {tab === 'schedules' && (
              <SelectField
                label=""
                aria-label="Filter by exam session"
                value={sessionFilter || 'all'}
                onValueChange={(val) => {
                  setSessionFilter(val === 'all' ? '' : val);
                  setPage(1);
                }}
                options={[
                  { value: 'all', label: 'All exam sessions' },
                  ...allSessions.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.status})`,
                  })),
                ]}
              />
            )}
          </div>
        </Card>

        <TabsContent value="schedules">
          <DataTable
            columns={scheduleColumns}
            data={schedules}
            total={schedulesTotal}
            page={page}
            pageSize={25}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={loadData}
            getRowId={(r) => r.id}
            emptyTitle="No exam schedules yet"
            emptyDescription="Create an exam schedule and allocate halls to run conflict checks."
          />
        </TabsContent>

        <TabsContent value="sessions">
          <DataTable
            columns={sessionColumns}
            data={sessions}
            total={sessionsTotal}
            page={page}
            pageSize={25}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={loadData}
            getRowId={(r) => r.id}
            emptyTitle="No exam sessions found"
            emptyDescription="Create an exam session (e.g. Semester 1 Final Exams) before scheduling courses."
          />
        </TabsContent>
      </Tabs>

      <SessionFormDialog
        open={sessionModalOpen}
        onOpenChange={setSessionModalOpen}
        onSaved={async () => {
          await Promise.all([loadData(), loadReferenceData()]);
        }}
      />

      <ScheduleFormDialog
        open={scheduleModalOpen}
        onOpenChange={(open) => {
          setScheduleModalOpen(open);
          if (!open) setEditingSchedule(null);
        }}
        schedule={editingSchedule}
        sessions={allSessions}
        offerings={offerings}
        halls={halls}
        onSaved={loadData}
      />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction?.type === 'approve'
            ? 'Approve exam schedule'
            : confirmAction?.type === 'publish'
              ? 'Publish exam schedule'
              : 'Delete exam schedule'
        }
        description={
          confirmAction?.type === 'approve'
            ? 'Approve this exam schedule as Head of Examinations? Hall allocations will be locked for publishing.'
            : confirmAction?.type === 'publish'
              ? 'Publish this exam schedule? Eligible students will be able to view and register for it.'
              : 'Remove this exam schedule and its hall allocations?'
        }
        confirmLabel={
          confirmAction?.type === 'approve'
            ? 'Approve schedule'
            : confirmAction?.type === 'publish'
              ? 'Publish schedule'
              : 'Delete schedule'
        }
        variant={confirmAction?.type === 'delete-schedule' ? 'danger' : 'primary'}
        isLoading={actionLoading}
        onConfirm={handleConfirmScheduleAction}
      />
    </div>
  );
}

function SessionFormDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [name, setName] = React.useState('');
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [status, setStatus] = React.useState<'draft' | 'open'>('draft');
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setName('');
      setStartDate('');
      setEndDate('');
      setStatus('draft');
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !startDate || !endDate) {
      toast.error('Missing fields', 'Provide session name, start date, and end date.');
      return;
    }
    setSubmitting(true);
    try {
      await apiPost('/api/v1/exam-sessions', {
        name: name.trim(),
        startDate,
        endDate,
        status,
      });
      toast.success('Session created', `${name.trim()} is ready.`);
      onOpenChange(false);
      await onSaved();
    } catch (err) {
      toast.error(
        'Could not create session',
        err instanceof ApiError ? err.message : 'Please check the dates and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New exam session</DialogTitle>
          <DialogDescription>
            Define the examination period window before creating course schedules.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Session name"
            placeholder="e.g. 2025 Semester 1 Final Examinations"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Start date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="End date"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <SelectField
            label="Initial status"
            value={status}
            onValueChange={(v) => setStatus(v as 'draft' | 'open')}
            options={[
              { value: 'draft', label: 'Draft' },
              { value: 'open', label: 'Open' },
            ]}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} loadingText="Creating...">
              Create session
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScheduleFormDialog({
  open,
  onOpenChange,
  schedule,
  sessions,
  offerings,
  halls,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: ExamScheduleRecord | null;
  sessions: ExamSessionRecord[];
  offerings: CourseOfferingOption[];
  halls: HallOption[];
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const isEditing = Boolean(schedule);

  const [examSessionId, setExamSessionId] = React.useState('');
  const [courseOfferingId, setCourseOfferingId] = React.useState('');
  const [startsAt, setStartsAt] = React.useState('');
  const [endsAt, setEndsAt] = React.useState('');
  const [allocations, setAllocations] = React.useState<
    Array<{ hallId: string; allocatedCapacity: string }>
  >([]);

  const [checkingConflicts, setCheckingConflicts] = React.useState(false);
  const [conflictResult, setConflictResult] = React.useState<ConflictCheckResult | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (schedule) {
      setExamSessionId(schedule.examSessionId);
      setCourseOfferingId(schedule.courseOfferingId);
      setStartsAt(toLocalDatetimeInput(schedule.startsAt));
      setEndsAt(toLocalDatetimeInput(schedule.endsAt));
      setAllocations(
        (schedule.hallAllocations ?? []).map((a) => ({
          hallId: a.hallId,
          allocatedCapacity: String(a.allocatedCapacity),
        })),
      );
    } else {
      setExamSessionId(sessions.find((s) => s.status !== 'closed')?.id ?? '');
      setCourseOfferingId(offerings[0]?.id ?? '');
      setStartsAt('');
      setEndsAt('');
      setAllocations(
        halls[0] ? [{ hallId: halls[0].id, allocatedCapacity: String(halls[0].capacity) }] : [],
      );
    }
    setConflictResult(null);
  }, [open, schedule, sessions, offerings, halls]);

  const parsedAllocations = allocations
    .filter((a) => a.hallId && Number(a.allocatedCapacity) > 0)
    .map((a) => ({
      hallId: a.hallId,
      allocatedCapacity: Number(a.allocatedCapacity),
    }));

  const handleCheckConflicts = async () => {
    if (!courseOfferingId || !startsAt || !endsAt) {
      toast.error('Incomplete schedule', 'Select a course offering and exam start/end times first.');
      return;
    }
    setCheckingConflicts(true);
    try {
      const res = await apiPost<ConflictCheckResult>('/api/v1/exam-schedules/check-conflicts', {
        ...(schedule ? { excludeScheduleId: schedule.id } : {}),
        ...(examSessionId ? { examSessionId } : {}),
        courseOfferingId,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        hallAllocations: parsedAllocations,
      });
      setConflictResult(res);
      if (!res.hasConflicts) {
        toast.success('No conflicts found', 'Hall capacity, hall times, and student timetables are clear.');
      }
    } catch (err) {
      toast.error(
        'Conflict check failed',
        err instanceof ApiError ? err.message : 'Unable to check schedule conflicts.',
      );
    } finally {
      setCheckingConflicts(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examSessionId || !courseOfferingId || !startsAt || !endsAt) {
      toast.error('Missing fields', 'Select an exam session, course offering, and time window.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        examSessionId,
        courseOfferingId,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        hallAllocations: parsedAllocations,
      };
      if (isEditing && schedule) {
        await apiPatch(`/api/v1/exam-schedules/${schedule.id}`, payload);
        toast.success('Schedule updated', 'Changes to exam time and hall allocations saved.');
      } else {
        await apiPost('/api/v1/exam-schedules', { ...payload, status: 'scheduled' });
        toast.success('Schedule created', 'Exam schedule is ready for Head of Examinations approval.');
      }
      onOpenChange(false);
      await onSaved();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save exam schedule.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit exam schedule' : 'Create exam schedule'}</DialogTitle>
          <DialogDescription>
            Assign a course offering to an exam session, allocate one or more halls, and run a conflict check.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Exam session"
              required
              value={examSessionId}
              onValueChange={setExamSessionId}
              options={sessions
                .filter((s) => s.status !== 'closed')
                .map((s) => ({ value: s.id, label: `${s.name} (${s.status})` }))}
              placeholder="Select exam session"
            />
            <SelectField
              label="Course offering"
              required
              value={courseOfferingId}
              onValueChange={setCourseOfferingId}
              options={offerings.map((o) => {
                const code = o.courseCode ?? o.course?.code ?? '';
                const title = o.courseTitle ?? o.course?.title ?? 'Course';
                return {
                  value: o.id,
                  label: code ? `${code} — ${title}` : title,
                };
              })}
              placeholder="Select course offering"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Starts at"
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
            <Input
              label="Ends at"
              type="datetime-local"
              required
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </div>

          <div className="space-y-2 rounded-control border border-border bg-surface/50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink-primary">
                Hall allocations
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const used = new Set(allocations.map((a) => a.hallId));
                  const nextHall = halls.find((h) => !used.has(h.id)) ?? halls[0];
                  if (!nextHall) return;
                  setAllocations((prev) => [
                    ...prev,
                    { hallId: nextHall.id, allocatedCapacity: String(nextHall.capacity) },
                  ]);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add hall
              </Button>
            </div>

            {allocations.length === 0 ? (
              <p className="text-[12px] text-ink-secondary">
                No halls added yet. Add at least one hall before approval.
              </p>
            ) : (
              <div className="space-y-2">
                {allocations.map((alloc, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_130px_auto] items-end gap-2">
                    <SelectField
                      label={idx === 0 ? 'Hall' : ''}
                      value={alloc.hallId}
                      onValueChange={(val) =>
                        setAllocations((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, hallId: val } : row)),
                        )
                      }
                      options={halls.map((h) => ({
                        value: h.id,
                        label: `${h.name} · ${h.building} (cap ${h.capacity})`,
                      }))}
                    />
                    <Input
                      label={idx === 0 ? 'Allocated seats' : ''}
                      type="number"
                      min={1}
                      max={5000}
                      value={alloc.allocatedCapacity}
                      onChange={(e) =>
                        setAllocations((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, allocatedCapacity: e.target.value } : row,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove hall allocation"
                      onClick={() =>
                        setAllocations((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-status-rejected" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {conflictResult && (
            <div
              role="status"
              className={
                conflictResult.hasConflicts
                  ? 'space-y-2 rounded-control border border-status-review-border bg-status-review-bg p-3 text-[13px]'
                  : 'flex items-center gap-2 rounded-control border border-status-approved-border bg-status-approved-bg p-3 text-[13px] text-status-approved'
              }
            >
              {!conflictResult.hasConflicts ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    All clear — {formatCount(conflictResult.capacityCheck.totalAllocatedCapacity)} seats
                    allocated for {formatCount(conflictResult.capacityCheck.enrolledCount)} enrolled students.
                  </span>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 font-semibold text-status-review">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Schedule warnings detected</span>
                  </div>
                  {!conflictResult.capacityCheck.sufficient && (
                    <p className="text-ink-primary">
                      Capacity shortfall: {formatCount(conflictResult.capacityCheck.shortfall)} more seats
                      needed ({formatCount(conflictResult.capacityCheck.totalAllocatedCapacity)} allocated vs{' '}
                      {formatCount(conflictResult.capacityCheck.enrolledCount)} enrolled).
                    </p>
                  )}
                  {conflictResult.capacityCheck.hallCapacityExceeded.map((h) => (
                    <p key={h.hallId} className="text-ink-primary">
                      Hall capacity exceeded: {h.hallName} allocated {h.allocatedCapacity} seats (max{' '}
                      {h.hallCapacity}).
                    </p>
                  ))}
                  {conflictResult.hallOverlaps.map((o) => (
                    <p key={`${o.hallId}-${o.conflictingScheduleId}`} className="text-ink-primary">
                      Hall overlap in {o.hallName} ({o.building}): clashes with {o.conflictingCourseCode} (
                      {formatDateTime(o.startsAt)}).
                    </p>
                  ))}
                  {conflictResult.studentClashes.map((c) => (
                    <p key={c.conflictingScheduleId} className="text-ink-primary">
                      Student timetable clash: {formatCount(c.affectedStudentCount)} enrolled students also
                      have {c.courseCode} ({formatDateTime(c.startsAt)}).
                    </p>
                  ))}
                </>
              )}
            </div>
          )}

          <DialogFooter className="sm:justify-between">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCheckConflicts}
              isLoading={checkingConflicts}
              loadingText="Checking..."
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Run conflict check
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" isLoading={submitting} loadingText="Saving...">
                {isEditing ? 'Save changes' : 'Create schedule'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
