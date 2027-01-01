import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Plus,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { PERMISSIONS } from '@nsbm/shared';
import {
  ApiError,
  apiGet,
  apiPost,
  type PaginatedResponse,
} from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatCount, formatDateTime } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, MetricCard } from '@/components/ui/Card';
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

interface ExamScheduleOption {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  examSession?: { id: string; name: string };
  courseOffering?: {
    course?: { id: string; code: string; title: string };
  };
  hallAllocations?: Array<{
    hallId: string;
    hall?: { id: string; name: string; building: string };
  }>;
}

interface InvigilatorAssignmentRecord {
  id: string;
  examScheduleId: string;
  userId: string;
  hallId: string;
  createdAt: string;
  user?: {
    id: string;
    fullName: string;
    email: string;
  };
  hall?: {
    id: string;
    name: string;
    building: string;
  };
}

interface AttendanceRecord {
  id?: string;
  examScheduleId: string;
  studentId: string;
  present: boolean | null;
  recordedAt?: string | null;
  student?: {
    id: string;
    registrationNo: string;
    user?: {
      id: string;
      fullName: string;
      email?: string;
    };
  };
  recorder?: {
    id: string;
    fullName: string;
  } | null;
}

interface AttendanceResponse {
  locked?: boolean;
  completed?: boolean;
  items?: AttendanceRecord[];
  data?: AttendanceRecord[];
  total?: number;
}

interface ExamIncidentRecord {
  id: string;
  examScheduleId: string;
  hallId: string;
  description: string;
  reportedBy: string;
  reportedAt: string;
  hall?: {
    id: string;
    name: string;
    building: string;
  };
  reporter?: {
    id: string;
    fullName: string;
  };
}

interface UserOption {
  id: string;
  fullName: string;
  email: string;
}

interface HallOption {
  id: string;
  name: string;
  building: string;
}

function normalizeList<T>(
  res: PaginatedResponse<T> | { data?: T[]; items?: T[]; total?: number } | T[],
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

export function ConductPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canRecordConduct = hasPermission(PERMISSIONS.CONDUCT_RECORD);

  const [schedules, setSchedules] = React.useState<ExamScheduleOption[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<'invigilators' | 'attendance' | 'incidents'>(
    'invigilators',
  );

  // Reference options
  const [users, setUsers] = React.useState<UserOption[]>([]);
  const [halls, setHalls] = React.useState<HallOption[]>([]);

  // Invigilators
  const [invigilators, setInvigilators] = React.useState<InvigilatorAssignmentRecord[]>([]);
  const [invigLoading, setInvigLoading] = React.useState(false);
  const [invigError, setInvigError] = React.useState<string | null>(null);
  const [assignModalOpen, setAssignModalOpen] = React.useState(false);
  const [assignUserId, setAssignUserId] = React.useState('');
  const [assignHallId, setAssignHallId] = React.useState('');
  const [assignError, setAssignError] = React.useState<string | null>(null);
  const [assigning, setAssigning] = React.useState(false);

  // Attendance
  const [attendance, setAttendance] = React.useState<AttendanceRecord[]>([]);
  const [attendanceLocked, setAttendanceLocked] = React.useState(false);
  const [attendanceLoading, setAttendanceLoading] = React.useState(false);
  const [attendanceError, setAttendanceError] = React.useState<string | null>(null);
  const [savingStudentId, setSavingStudentId] = React.useState<string | null>(null);

  // Incidents (append-only)
  const [incidents, setIncidents] = React.useState<ExamIncidentRecord[]>([]);
  const [incidentsLoading, setIncidentsLoading] = React.useState(false);
  const [incidentsError, setIncidentsError] = React.useState<string | null>(null);
  const [incidentModalOpen, setIncidentModalOpen] = React.useState(false);
  const [incidentHallId, setIncidentHallId] = React.useState('');
  const [incidentDescription, setIncidentDescription] = React.useState('');
  const [submittingIncident, setSubmittingIncident] = React.useState(false);

  // Complete conduct confirmation
  const [completeConfirmOpen, setCompleteConfirmOpen] = React.useState(false);
  const [completing, setCompleting] = React.useState(false);

  const selectedSchedule = React.useMemo(
    () => schedules.find((s) => s.id === selectedScheduleId) ?? null,
    [schedules, selectedScheduleId],
  );

  const isConductLocked =
    attendanceLocked || selectedSchedule?.status === 'completed';

  const loadInitialOptions = React.useCallback(async () => {
    try {
      const [schedRes, hallRes] = await Promise.all([
        apiGet<PaginatedResponse<ExamScheduleOption>>('/api/v1/exam-schedules?pageSize=100'),
        apiGet<PaginatedResponse<HallOption>>('/api/v1/halls?pageSize=100'),
      ]);
      const schedItems = normalizeList(schedRes).items;
      setSchedules(schedItems);
      setHalls(normalizeList(hallRes).items);
      if (schedItems.length > 0 && !selectedScheduleId) {
        setSelectedScheduleId(schedItems[0].id);
      }
    } catch {
      // Handled gracefully if empty
    }

    try {
      const userRes = await apiGet<PaginatedResponse<UserOption>>('/api/v1/users?pageSize=100');
      setUsers(normalizeList(userRes).items);
    } catch {
      // Non-admin roles may not have users.read
    }
  }, [selectedScheduleId]);

  const loadInvigilators = React.useCallback(async (scheduleId: string) => {
    if (!scheduleId) return;
    setInvigLoading(true);
    setInvigError(null);
    try {
      const res = await apiGet<
        PaginatedResponse<InvigilatorAssignmentRecord> | InvigilatorAssignmentRecord[]
      >(`/api/v1/conduct/invigilators/${scheduleId}`);
      setInvigilators(normalizeList(res).items);
    } catch (err) {
      setInvigError(
        err instanceof ApiError ? err.message : 'Unable to load invigilator assignments.',
      );
    } finally {
      setInvigLoading(false);
    }
  }, []);

  const loadAttendance = React.useCallback(async (scheduleId: string) => {
    if (!scheduleId) return;
    setAttendanceLoading(true);
    setAttendanceError(null);
    try {
      const res = await apiGet<AttendanceResponse | AttendanceRecord[]>(
        `/api/v1/conduct/attendance/${scheduleId}`,
      );
      if (Array.isArray(res)) {
        setAttendance(res);
        setAttendanceLocked(false);
      } else {
        setAttendance(normalizeList(res).items);
        setAttendanceLocked(Boolean(res.locked ?? res.completed));
      }
    } catch (err) {
      setAttendanceError(
        err instanceof ApiError ? err.message : 'Unable to load attendance records.',
      );
    } finally {
      setAttendanceLoading(false);
    }
  }, []);

  const loadIncidents = React.useCallback(async (scheduleId: string) => {
    if (!scheduleId) return;
    setIncidentsLoading(true);
    setIncidentsError(null);
    try {
      const res = await apiGet<PaginatedResponse<ExamIncidentRecord> | ExamIncidentRecord[]>(
        `/api/v1/conduct/incidents/${scheduleId}`,
      );
      setIncidents(normalizeList(res).items);
    } catch (err) {
      setIncidentsError(
        err instanceof ApiError ? err.message : 'Unable to load incident log.',
      );
    } finally {
      setIncidentsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadInitialOptions();
  }, [loadInitialOptions]);

  React.useEffect(() => {
    if (!selectedScheduleId) return;
    void loadInvigilators(selectedScheduleId);
    void loadAttendance(selectedScheduleId);
    void loadIncidents(selectedScheduleId);
  }, [selectedScheduleId, loadInvigilators, loadAttendance, loadIncidents]);

  const availableHallsForSchedule = React.useMemo(() => {
    const allocated =
      selectedSchedule?.hallAllocations
        ?.map((a) => a.hall)
        .filter((h): h is { id: string; name: string; building: string } => Boolean(h)) ?? [];
    return allocated.length > 0 ? allocated : halls;
  }, [selectedSchedule, halls]);

  const handleAssignInvigilator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScheduleId || !assignUserId || !assignHallId) {
      setAssignError('Select both an invigilator and a hall.');
      return;
    }

    setAssigning(true);
    setAssignError(null);
    try {
      await apiPost('/api/v1/conduct/invigilators', {
        examScheduleId: selectedScheduleId,
        userId: assignUserId,
        hallId: assignHallId,
      });
      toast.success('Invigilator assigned');
      setAssignModalOpen(false);
      await loadInvigilators(selectedScheduleId);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Could not assign invigilator (possible schedule time clash).';
      setAssignError(msg);
      toast.error('Assignment failed', msg);
    } finally {
      setAssigning(false);
    }
  };

  const handleMarkAttendance = async (studentId: string, present: boolean) => {
    if (!selectedScheduleId || isConductLocked) return;
    setSavingStudentId(studentId);
    try {
      await apiPost('/api/v1/conduct/attendance', {
        examScheduleId: selectedScheduleId,
        studentId,
        present,
      });
      setAttendance((prev) =>
        prev.map((row) =>
          row.studentId === studentId
            ? { ...row, present, recordedAt: new Date().toISOString() }
            : row,
        ),
      );
      toast.success(`Marked ${present ? 'present' : 'absent'}`);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.status === 400)) {
        setAttendanceLocked(true);
      }
      toast.error(
        'Attendance update failed',
        err instanceof ApiError ? err.message : 'Unable to mark attendance.',
      );
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleLogIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScheduleId || !incidentHallId || !incidentDescription.trim()) return;

    setSubmittingIncident(true);
    try {
      await apiPost('/api/v1/conduct/incidents', {
        examScheduleId: selectedScheduleId,
        hallId: incidentHallId,
        description: incidentDescription.trim(),
      });
      toast.success('Incident recorded in append-only log');
      setIncidentModalOpen(false);
      setIncidentDescription('');
      await loadIncidents(selectedScheduleId);
    } catch (err) {
      toast.error(
        'Incident log failed',
        err instanceof ApiError ? err.message : 'Could not record incident.',
      );
    } finally {
      setSubmittingIncident(false);
    }
  };

  const handleCompleteConduct = async () => {
    if (!selectedScheduleId) return;
    setCompleting(true);
    try {
      await apiPost(`/api/v1/conduct/${selectedScheduleId}/complete`);
      setAttendanceLocked(true);
      setSchedules((prev) =>
        prev.map((s) => (s.id === selectedScheduleId ? { ...s, status: 'completed' } : s)),
      );
      toast.success('Exam conduct completed', 'Attendance is now permanently locked.');
      setCompleteConfirmOpen(false);
      await loadAttendance(selectedScheduleId);
    } catch (err) {
      toast.error(
        'Completion failed',
        err instanceof ApiError ? err.message : 'Unable to complete exam conduct.',
      );
    } finally {
      setCompleting(false);
    }
  };

  const attendanceCounts = React.useMemo(() => {
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    for (const row of attendance) {
      if (row.present === true) present += 1;
      else if (row.present === false) absent += 1;
      else unmarked += 1;
    }
    return { present, absent, unmarked };
  }, [attendance]);

  const invigilatorColumns = React.useMemo<ColumnDef<InvigilatorAssignmentRecord, unknown>[]>(
    () => [
      {
        id: 'user',
        header: 'Invigilator',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-ink-primary">
              {row.original.user?.fullName ?? row.original.userId}
            </p>
            {row.original.user?.email && (
              <p className="text-[12px] text-ink-secondary">{row.original.user.email}</p>
            )}
          </div>
        ),
      },
      {
        id: 'hall',
        header: 'Assigned Hall',
        cell: ({ row }) => (
          <span className="text-ink-primary">
            {row.original.hall
              ? `${row.original.hall.name} (${row.original.hall.building})`
              : row.original.hallId}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Assigned At',
        cell: ({ row }) => (
          <span className="text-ink-secondary">{formatDateTime(row.original.createdAt)}</span>
        ),
      },
    ],
    [],
  );

  const attendanceColumns = React.useMemo<ColumnDef<AttendanceRecord, unknown>[]>(
    () => [
      {
        id: 'regNo',
        header: 'Registration No',
        cell: ({ row }) => (
          <span className="font-mono text-[13px] font-medium text-ink-primary">
            {row.original.student?.registrationNo ?? row.original.studentId}
          </span>
        ),
      },
      {
        id: 'studentName',
        header: 'Student',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-ink-primary">
              {row.original.student?.user?.fullName ?? 'Student'}
            </p>
            {row.original.student?.user?.email && (
              <p className="text-[12px] text-ink-secondary">
                {row.original.student.user.email}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'status',
        header: 'Attendance',
        cell: ({ row }) => {
          if (row.original.present === true) return <Badge variant="approved">Present</Badge>;
          if (row.original.present === false) return <Badge variant="rejected">Absent</Badge>;
          return <Badge variant="neutral">Unmarked</Badge>;
        },
      },
      {
        id: 'recordedAt',
        header: 'Recorded',
        cell: ({ row }) => (
          <span className="text-[12px] text-ink-secondary">
            {row.original.recordedAt ? formatDateTime(row.original.recordedAt) : '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Mark',
        cell: ({ row }) => {
          const isSaving = savingStudentId === row.original.studentId;
          return (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={row.original.present === true ? 'primary' : 'outline'}
                disabled={!canRecordConduct || isConductLocked || isSaving}
                onClick={() => void handleMarkAttendance(row.original.studentId, true)}
              >
                Present
              </Button>
              <Button
                size="sm"
                variant={row.original.present === false ? 'danger' : 'outline'}
                disabled={!canRecordConduct || isConductLocked || isSaving}
                onClick={() => void handleMarkAttendance(row.original.studentId, false)}
              >
                Absent
              </Button>
            </div>
          );
        },
      },
    ],
    [canRecordConduct, isConductLocked, savingStudentId],
  );

  const incidentColumns = React.useMemo<ColumnDef<ExamIncidentRecord, unknown>[]>(
    () => [
      {
        accessorKey: 'reportedAt',
        header: 'Reported At',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-[13px] text-ink-secondary">
            {formatDateTime(row.original.reportedAt)}
          </span>
        ),
      },
      {
        id: 'hall',
        header: 'Hall',
        cell: ({ row }) => (
          <span className="font-medium text-ink-primary">
            {row.original.hall
              ? `${row.original.hall.name} (${row.original.hall.building})`
              : row.original.hallId}
          </span>
        ),
      },
      {
        accessorKey: 'description',
        header: 'Incident Description',
        cell: ({ row }) => (
          <p className="max-w-xl whitespace-pre-wrap text-[13px] text-ink-primary">
            {row.original.description}
          </p>
        ),
      },
      {
        id: 'reporter',
        header: 'Reported By',
        cell: ({ row }) => (
          <span className="text-ink-secondary">
            {row.original.reporter?.fullName ?? row.original.reportedBy}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Conduct"
        description="Assign invigilators, mark candidate attendance, record examination incidents, and lock conduct upon completion."
        action={
          canRecordConduct && selectedScheduleId && !isConductLocked ? (
            <Button onClick={() => setCompleteConfirmOpen(true)}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Complete conduct</span>
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:max-w-lg">
            <SelectField
              label="Select exam schedule"
              value={selectedScheduleId}
              onValueChange={setSelectedScheduleId}
              placeholder="Choose an exam schedule"
              options={schedules.map((s) => ({
                value: s.id,
                label: `${s.courseOffering?.course?.code ?? 'Course'} — ${
                  s.examSession?.name ?? 'Session'
                } (${formatDateTime(s.startsAt)})`,
              }))}
            />
          </div>
          {selectedSchedule && (
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={isConductLocked ? 'locked' : selectedSchedule.status} />
              <span className="text-[13px] text-ink-secondary">
                {formatDateTime(selectedSchedule.startsAt)} –{' '}
                {formatDateTime(selectedSchedule.endsAt)}
              </span>
            </div>
          )}
        </div>
      </Card>

      {isConductLocked && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-card border border-status-rejected-border bg-status-rejected-bg p-4 text-status-rejected"
        >
          <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[14px] font-semibold">Attendance locked</p>
            <p className="mt-0.5 text-[13px]">
              Exam conduct has been marked complete for this schedule. Attendance records are
              read-only; incidents can still be appended if required.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Assigned invigilators"
          value={formatCount(invigilators.length)}
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Candidates present"
          value={formatCount(attendanceCounts.present)}
          detail={`${formatCount(attendanceCounts.unmarked)} unmarked`}
          icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Candidates absent"
          value={formatCount(attendanceCounts.absent)}
          icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Logged incidents"
          value={formatCount(incidents.length)}
          detail="Append-only audit log"
          icon={<ShieldAlert className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab(v as 'invigilators' | 'attendance' | 'incidents')
        }
      >
        <TabsList>
          <TabsTrigger value="invigilators">Invigilators</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="incidents">Incident Log</TabsTrigger>
        </TabsList>

        <TabsContent value="invigilators" className="space-y-4">
          {canRecordConduct && selectedScheduleId && (
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setAssignUserId(users[0]?.id ?? '');
                  setAssignHallId(availableHallsForSchedule[0]?.id ?? '');
                  setAssignError(null);
                  setAssignModalOpen(true);
                }}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Assign invigilator</span>
              </Button>
            </div>
          )}

          <DataTable
            columns={invigilatorColumns}
            data={invigilators}
            total={invigilators.length}
            page={1}
            pageSize={100}
            onPageChange={() => {}}
            isLoading={invigLoading}
            error={invigError}
            onRetry={() => void loadInvigilators(selectedScheduleId)}
            getRowId={(r) => r.id}
            emptyTitle="No invigilators assigned"
            emptyDescription="Assign invigilators to examination halls for this schedule."
          />
        </TabsContent>

        <TabsContent value="attendance" className="space-y-4">
          <DataTable
            columns={attendanceColumns}
            data={attendance}
            total={attendance.length}
            page={1}
            pageSize={100}
            onPageChange={() => {}}
            isLoading={attendanceLoading}
            error={attendanceError}
            onRetry={() => void loadAttendance(selectedScheduleId)}
            getRowId={(r) => r.studentId}
            emptyTitle="No candidates loaded"
            emptyDescription="Select an exam schedule with approved candidate registrations."
          />
        </TabsContent>

        <TabsContent value="incidents" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-ink-secondary">
              Incidents are append-only and cannot be edited or deleted once recorded.
            </p>
            {canRecordConduct && selectedScheduleId && (
              <Button
                onClick={() => {
                  setIncidentHallId(availableHallsForSchedule[0]?.id ?? '');
                  setIncidentDescription('');
                  setIncidentModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Log incident</span>
              </Button>
            )}
          </div>

          <DataTable
            columns={incidentColumns}
            data={incidents}
            total={incidents.length}
            page={1}
            pageSize={100}
            onPageChange={() => {}}
            isLoading={incidentsLoading}
            error={incidentsError}
            onRetry={() => void loadIncidents(selectedScheduleId)}
            getRowId={(r) => r.id}
            emptyTitle="No incidents reported"
            emptyDescription="No examination incidents have been logged for this schedule."
          />
        </TabsContent>
      </Tabs>

      {/* Assign Invigilator Modal */}
      <Dialog open={assignModalOpen} onOpenChange={setAssignModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign invigilator</DialogTitle>
            <DialogDescription>
              Assign a staff member to invigilate a hall. Time clashes with other schedules are
              checked automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleAssignInvigilator(e)} className="space-y-4">
            <SelectField
              label="Invigilator"
              required
              value={assignUserId}
              onValueChange={setAssignUserId}
              placeholder="Select staff member"
              options={users.map((u) => ({
                value: u.id,
                label: `${u.fullName} (${u.email})`,
              }))}
            />
            <SelectField
              label="Examination hall"
              required
              value={assignHallId}
              onValueChange={setAssignHallId}
              placeholder="Select hall"
              options={availableHallsForSchedule.map((h) => ({
                value: h.id,
                label: `${h.name} (${h.building})`,
              }))}
            />
            {assignError && (
              <p role="alert" className="text-[12px] text-status-rejected">
                {assignError}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setAssignModalOpen(false)}
                disabled={assigning}
              >
                Cancel
              </Button>
              <Button type="submit" isLoading={assigning} loadingText="Assigning...">
                Assign invigilator
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Log Incident Modal */}
      <Dialog open={incidentModalOpen} onOpenChange={setIncidentModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log examination incident</DialogTitle>
            <DialogDescription>
              This entry is permanent and append-only in the examination conduct record.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleLogIncident(e)} className="space-y-4">
            <SelectField
              label="Examination hall"
              required
              value={incidentHallId}
              onValueChange={setIncidentHallId}
              placeholder="Select hall"
              options={availableHallsForSchedule.map((h) => ({
                value: h.id,
                label: `${h.name} (${h.building})`,
              }))}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="incident-description"
                className="block text-[13px] font-medium text-ink-primary"
              >
                Incident description{' '}
                <span className="text-status-rejected" aria-hidden="true">
                  *
                </span>
              </label>
              <textarea
                id="incident-description"
                rows={4}
                required
                value={incidentDescription}
                onChange={(e) => setIncidentDescription(e.target.value)}
                placeholder="Describe what occurred, candidate registration number (if applicable), and action taken..."
                className="w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[14px] text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIncidentModalOpen(false)}
                disabled={submittingIncident}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={submittingIncident}
                loadingText="Recording..."
              >
                Record incident
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Complete Conduct Confirmation */}
      <ConfirmDialog
        open={completeConfirmOpen}
        onOpenChange={setCompleteConfirmOpen}
        title="Complete exam conduct?"
        description="Completing exam conduct permanently locks attendance marking for this exam schedule. You will still be able to view records and append incidents."
        confirmLabel="Complete & lock attendance"
        isLoading={completing}
        onConfirm={() => void handleCompleteConduct()}
      />
    </div>
  );
}
