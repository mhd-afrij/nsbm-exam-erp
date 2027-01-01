import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  Award,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  Plus,
  Save,
  Send,
  ArrowLeft,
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
import { Card, CardContent, CardHeader, CardTitle, MetricCard } from '@/components/ui/Card';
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
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';

interface CourseOfferingOption {
  id: string;
  semesterId?: string;
  course?: { id: string; code: string; title: string; credits?: number };
  semester?: {
    id: string;
    semesterNumber: number;
    academicYear?: { yearLabel: string };
  };
}

interface ExamSessionOption {
  id: string;
  name: string;
  status?: string;
}

interface StudentOption {
  id: string;
  registrationNo: string;
  user?: { id: string; fullName: string; email?: string };
}

interface GradeSheetRowRecord {
  id?: string;
  gradeSheetId?: string;
  studentId: string;
  rawMark: number | string;
  gradeLetter?: string | null;
  gradePoints?: number | string | null;
  scaleId?: string;
  student?: {
    id: string;
    registrationNo: string;
    user?: {
      id: string;
      fullName: string;
      email?: string;
    };
  };
}

interface GradeSheetRecord {
  id: string;
  courseOfferingId: string;
  examSessionId?: string | null;
  versionNo: number;
  status: 'draft' | 'submitted' | 'verified' | 'approved' | 'locked' | string;
  lockedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  courseOffering?: CourseOfferingOption;
  examSession?: ExamSessionOption | null;
  creator?: { id: string; fullName: string };
  rows?: GradeSheetRowRecord[];
  _count?: { rows?: number };
}

interface GpaCalculationResult {
  studentId?: string;
  semesterId?: string;
  gpa?: number | string;
  cgpa?: number | string;
  totalCredits?: number;
  calculatedCount?: number;
  results?: Array<{
    studentId: string;
    gpa: number | string;
    cgpa: number | string;
    totalCredits: number;
    student?: { registrationNo: string; user?: { fullName: string } };
  }>;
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

export function GradingPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canEnterMarks = hasPermission(PERMISSIONS.MARKS_ENTER);

  // Sheet list state
  const [sheets, setSheets] = React.useState<GradeSheetRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filterOfferingId, setFilterOfferingId] = React.useState('all');
  const [filterSessionId, setFilterSessionId] = React.useState('all');
  const [filterStatus, setFilterStatus] = React.useState('all');

  // Options
  const [offerings, setOfferings] = React.useState<CourseOfferingOption[]>([]);
  const [sessions, setSessions] = React.useState<ExamSessionOption[]>([]);
  const [students, setStudents] = React.useState<StudentOption[]>([]);

  // Active sheet editor
  const [activeSheet, setActiveSheet] = React.useState<GradeSheetRecord | null>(null);
  const [sheetLoading, setSheetLoading] = React.useState(false);
  const [draftMarks, setDraftMarks] = React.useState<Record<string, string>>({});
  const [savingDraft, setSavingDraft] = React.useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = React.useState(false);
  const [submittingSheet, setSubmittingSheet] = React.useState(false);

  // Add student row to active sheet (if not pre-populated)
  const [addStudentId, setAddStudentId] = React.useState('');
  const [addStudentMark, setAddStudentMark] = React.useState('');

  // Create / Open sheet dialog
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newOfferingId, setNewOfferingId] = React.useState('');
  const [newSessionId, setNewSessionId] = React.useState('');
  const [creatingSheet, setCreatingSheet] = React.useState(false);

  // GPA calculation dialog
  const [gpaOpen, setGpaOpen] = React.useState(false);
  const [gpaSemesterId, setGpaSemesterId] = React.useState('');
  const [gpaStudentId, setGpaStudentId] = React.useState('all');
  const [calculatingGpa, setCalculatingGpa] = React.useState(false);
  const [gpaResult, setGpaResult] = React.useState<GpaCalculationResult | null>(null);

  const loadOptions = React.useCallback(async () => {
    try {
      const [offRes, sessRes, stuRes] = await Promise.all([
        apiGet<PaginatedResponse<CourseOfferingOption>>('/api/v1/course-offerings?pageSize=100'),
        apiGet<PaginatedResponse<ExamSessionOption>>('/api/v1/exam-sessions?pageSize=100'),
        apiGet<PaginatedResponse<StudentOption>>('/api/v1/students?pageSize=100'),
      ]);
      setOfferings(normalizeList(offRes).items);
      setSessions(normalizeList(sessRes).items);
      setStudents(normalizeList(stuRes).items);
    } catch {
      // Options remain empty if user lacks read access
    }
  }, []);

  const loadSheets = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        courseOfferingId: filterOfferingId === 'all' ? undefined : filterOfferingId,
        examSessionId: filterSessionId === 'all' ? undefined : filterSessionId,
        status: filterStatus === 'all' ? undefined : filterStatus,
      });
      const res = await apiGet<PaginatedResponse<GradeSheetRecord>>(
        `/api/v1/grading/sheets${qs}`,
      );
      const normalized = normalizeList(res);
      setSheets(normalized.items);
      setTotal(normalized.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load grade sheets.');
    } finally {
      setLoading(false);
    }
  }, [page, filterOfferingId, filterSessionId, filterStatus]);

  React.useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  React.useEffect(() => {
    loadSheets();
  }, [loadSheets]);

  const openSheetDetail = React.useCallback(
    async (sheetId: string) => {
      setSheetLoading(true);
      try {
        const detail = await apiGet<GradeSheetRecord>(`/api/v1/grading/sheets/${sheetId}`);
        setActiveSheet(detail);
        const markMap: Record<string, string> = {};
        for (const row of detail.rows ?? []) {
          markMap[row.studentId] =
            row.rawMark !== null && row.rawMark !== undefined ? String(row.rawMark) : '';
        }
        setDraftMarks(markMap);
      } catch (err) {
        toast.error(
          'Unable to open grade sheet',
          err instanceof ApiError ? err.message : 'Please try again.',
        );
      } finally {
        setSheetLoading(false);
      }
    },
    [toast],
  );

  const handleCreateOrOpenSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOfferingId) {
      toast.error('Course offering required', 'Select a course offering to open a grade sheet.');
      return;
    }
    setCreatingSheet(true);
    try {
      const created = await apiPost<GradeSheetRecord>('/api/v1/grading/sheets', {
        courseOfferingId: newOfferingId,
        ...(newSessionId ? { examSessionId: newSessionId } : {}),
      });
      toast.success('Grade sheet ready', `Opened version v${created.versionNo}.`);
      setCreateOpen(false);
      setNewOfferingId('');
      setNewSessionId('');
      await loadSheets();
      await openSheetDetail(created.id);
    } catch (err) {
      toast.error(
        'Could not open grade sheet',
        err instanceof ApiError ? err.message : 'Please verify your selection and try again.',
      );
    } finally {
      setCreatingSheet(false);
    }
  };

  const handleAddStudentRow = () => {
    if (!activeSheet || !addStudentId) return;
    const numeric = Number(addStudentMark);
    if (addStudentMark.trim() === '' || Number.isNaN(numeric) || numeric < 0 || numeric > 100) {
      toast.error('Invalid mark', 'Enter a numeric mark between 0 and 100.');
      return;
    }
    const existingRows = activeSheet.rows ?? [];
    if (existingRows.some((r) => r.studentId === addStudentId)) {
      setDraftMarks((prev) => ({ ...prev, [addStudentId]: String(numeric) }));
    } else {
      const studentObj = students.find((s) => s.id === addStudentId);
      setActiveSheet({
        ...activeSheet,
        rows: [
          ...existingRows,
          {
            studentId: addStudentId,
            rawMark: numeric,
            gradeLetter: null,
            gradePoints: null,
            student: studentObj,
          },
        ],
      });
      setDraftMarks((prev) => ({ ...prev, [addStudentId]: String(numeric) }));
    }
    setAddStudentId('');
    setAddStudentMark('');
  };

  const handleSaveDraft = async () => {
    if (!activeSheet) return;
    const rowsPayload: Array<{ studentId: string; rawMark: number }> = [];
    for (const [studentId, val] of Object.entries(draftMarks)) {
      if (val.trim() === '') continue;
      const numeric = Number(val);
      if (Number.isNaN(numeric) || numeric < 0 || numeric > 100) {
        toast.error('Invalid mark', 'All marks must be numbers between 0 and 100.');
        return;
      }
      rowsPayload.push({ studentId, rawMark: numeric });
    }

    if (rowsPayload.length === 0) {
      toast.error('No marks to save', 'Enter at least one student mark before saving.');
      return;
    }

    setSavingDraft(true);
    try {
      await apiPost(`/api/v1/grading/sheets/${activeSheet.id}/rows`, {
        rows: rowsPayload,
      });
      toast.success(
        'Draft marks saved',
        'Letter grades and grade points have been resolved from the active grade scale.',
      );
      await openSheetDetail(activeSheet.id);
      await loadSheets();
    } catch (err) {
      toast.error(
        'Could not save marks',
        err instanceof ApiError ? err.message : 'Ensure the sheet is still in draft status.',
      );
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSubmitSheet = async () => {
    if (!activeSheet) return;
    setSubmittingSheet(true);
    try {
      await apiPost(`/api/v1/grading/sheets/${activeSheet.id}/submit`);
      toast.success(
        'Grade sheet submitted',
        'The sheet is now locked for lecturer edits and queued for verification.',
      );
      setSubmitConfirmOpen(false);
      await openSheetDetail(activeSheet.id);
      await loadSheets();
    } catch (err) {
      toast.error(
        'Submission failed',
        err instanceof ApiError ? err.message : 'Unable to submit this grade sheet.',
      );
    } finally {
      setSubmittingSheet(false);
    }
  };

  const handleCalculateGpa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gpaSemesterId) {
      toast.error('Semester required', 'Select a semester to calculate GPA and CGPA.');
      return;
    }
    setCalculatingGpa(true);
    setGpaResult(null);
    try {
      const res = await apiPost<GpaCalculationResult>('/api/v1/grading/gpa/calculate', {
        semesterId: gpaSemesterId,
        ...(gpaStudentId !== 'all' ? { studentId: gpaStudentId } : {}),
      });
      setGpaResult(res);
      toast.success('GPA calculated', 'Semester GPA and cumulative CGPA have been updated.');
    } catch (err) {
      toast.error(
        'GPA calculation failed',
        err instanceof ApiError ? err.message : 'Unable to calculate GPA for the selected scope.',
      );
    } finally {
      setCalculatingGpa(false);
    }
  };

  const semesterOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const off of offerings) {
      const semId = off.semester?.id ?? off.semesterId;
      if (semId && !map.has(semId)) {
        const year = off.semester?.academicYear?.yearLabel
          ? `${off.semester.academicYear.yearLabel} — `
          : '';
        const semNo = off.semester?.semesterNumber ?? '';
        map.set(semId, `${year}Semester ${semNo}`);
      }
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [offerings]);

  const draftCount = sheets.filter((s) => s.status === 'draft').length;
  const submittedCount = sheets.filter((s) => s.status === 'submitted').length;
  const approvedCount = sheets.filter(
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
        id: 'rowsCount',
        header: 'Entries',
        cell: ({ row }) => {
          const count = row.original._count?.rows ?? row.original.rows?.length ?? 0;
          return <span className="tabular-nums text-ink-secondary">{formatCount(count)}</span>;
        },
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'updatedAt',
        header: 'Last updated',
        cell: ({ row }) => (
          <span className="text-[13px] text-ink-secondary">
            {formatDateTime(row.original.updatedAt)}
          </span>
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
              onClick={() => openSheetDetail(row.original.id)}
            >
              {row.original.status === 'draft' && canEnterMarks ? 'Enter marks' : 'View sheet'}
            </Button>
          </div>
        ),
      },
    ],
    [canEnterMarks, openSheetDetail],
  );

  // Sheet Marks Entry View
  if (activeSheet) {
    const isDraft = activeSheet.status === 'draft';
    const course = activeSheet.courseOffering?.course;
    const rows = activeSheet.rows ?? [];

    return (
      <div>
        <PageHeader
          title={
            course
              ? `${course.code} — ${course.title}`
              : 'Grade sheet marks entry'
          }
          description={`Grade sheet v${activeSheet.versionNo} · Enter raw marks (0–100) to resolve letter grades and grade points.`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setActiveSheet(null)}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to grade sheets
              </Button>
              {isDraft && canEnterMarks && (
                <>
                  <Button
                    variant="outline"
                    onClick={handleSaveDraft}
                    isLoading={savingDraft}
                    loadingText="Saving..."
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Save draft
                  </Button>
                  <Button
                    onClick={() => setSubmitConfirmOpen(true)}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Submit sheet
                  </Button>
                </>
              )}
            </div>
          }
        />

        {!isDraft && (
          <Card className="mb-4 border-status-submitted-border bg-status-submitted-bg/40">
            <CardContent className="flex items-center gap-3 py-3">
              <Lock className="h-4 w-4 shrink-0 text-status-submitted" aria-hidden="true" />
              <p className="text-[13px] text-ink-primary">
                This grade sheet is <strong className="font-semibold">{activeSheet.status}</strong>{' '}
                and is locked from lecturer edits. Any post-lock changes require Head of
                Examinations approval.
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <div>
              <CardTitle>Student marks ledger</CardTitle>
              <p className="mt-1 text-[13px] text-ink-secondary">
                {formatCount(rows.length)} student {rows.length === 1 ? 'record' : 'records'} in
                this sheet
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="neutral">v{activeSheet.versionNo}</Badge>
              <StatusBadge status={activeSheet.status} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {isDraft && canEnterMarks && students.length > 0 && (
              <div className="flex flex-col gap-3 rounded-card border border-border bg-surface/60 p-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <SelectField
                    label="Add or update student"
                    value={addStudentId}
                    onValueChange={setAddStudentId}
                    placeholder="Select student..."
                    options={students.map((s) => ({
                      value: s.id,
                      label: `${s.registrationNo} — ${s.user?.fullName ?? 'Student'}`,
                    }))}
                  />
                </div>
                <div className="w-full sm:w-36">
                  <Input
                    label="Raw mark"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    placeholder="0 – 100"
                    value={addStudentMark}
                    onChange={(e) => setAddStudentMark(e.target.value)}
                  />
                </div>
                <Button variant="secondary" onClick={handleAddStudentRow}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add row
                </Button>
              </div>
            )}

            {sheetLoading ? (
              <div className="py-10 text-center text-[13px] text-ink-secondary">
                Loading grade sheet rows...
              </div>
            ) : rows.length === 0 ? (
              <div className="rounded-card border border-dashed border-border py-10 text-center">
                <p className="text-[14px] font-medium text-ink-primary">
                  No student marks recorded yet
                </p>
                <p className="mt-1 text-[13px] text-ink-secondary">
                  Add students above and save draft marks to resolve letter grades.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-card border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Registration no.</TableHead>
                      <TableHead>Student name</TableHead>
                      <TableHead className="w-40">Raw mark (0–100)</TableHead>
                      <TableHead>Letter grade</TableHead>
                      <TableHead className="text-right">Grade points</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => {
                      const markValue = draftMarks[row.studentId] ?? String(row.rawMark ?? '');
                      return (
                        <TableRow key={row.studentId}>
                          <TableCell className="tabular-nums font-medium text-ink-primary">
                            {row.student?.registrationNo ?? row.studentId}
                          </TableCell>
                          <TableCell className="text-ink-primary">
                            {row.student?.user?.fullName ?? '—'}
                          </TableCell>
                          <TableCell>
                            {isDraft && canEnterMarks ? (
                              <Input
                                aria-label={`Mark for ${row.student?.registrationNo ?? row.studentId}`}
                                type="number"
                                min={0}
                                max={100}
                                step="0.01"
                                value={markValue}
                                onChange={(e) =>
                                  setDraftMarks((prev) => ({
                                    ...prev,
                                    [row.studentId]: e.target.value,
                                  }))
                                }
                                className="h-8 tabular-nums"
                              />
                            ) : (
                              <span className="tabular-nums font-medium text-ink-primary">
                                {row.rawMark}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {row.gradeLetter ? (
                              <Badge variant="verified">{row.gradeLetter}</Badge>
                            ) : (
                              <span className="text-[12px] text-ink-muted">Pending save</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-medium text-ink-primary">
                            {row.gradePoints !== null && row.gradePoints !== undefined
                              ? Number(row.gradePoints).toFixed(2)
                              : '—'}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <ConfirmDialog
          open={submitConfirmOpen}
          onOpenChange={setSubmitConfirmOpen}
          title="Submit grade sheet"
          description="Submitting locks this grade sheet from further lecturer edits and sends it to the HoD / Internal Examiner for verification. Save any unsaved draft marks before submitting."
          confirmLabel="Submit sheet"
          variant="primary"
          isLoading={submittingSheet}
          onConfirm={handleSubmitSheet}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Grading & marks entry"
        description="Create draft grade sheets, record student marks against the active grade scale, and calculate semester GPA."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setGpaResult(null);
                setGpaOpen(true);
              }}
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              Calculate GPA
            </Button>
            {canEnterMarks && (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Open grade sheet
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Grade sheets"
          value={formatCount(total)}
          icon={<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Draft"
          value={formatCount(draftCount)}
          detail="Editable by lecturer"
          icon={<Award className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Submitted"
          value={formatCount(submittedCount)}
          detail="Awaiting verification"
          icon={<Send className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Approved & locked"
          value={formatCount(approvedCount)}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <Card className="mb-4">
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SelectField
            label="Course offering"
            value={filterOfferingId}
            onValueChange={(val) => {
              setFilterOfferingId(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All course offerings' },
              ...offerings.map((o) => ({
                value: o.id,
                label: o.course ? `${o.course.code} — ${o.course.title}` : o.id,
              })),
            ]}
          />
          <SelectField
            label="Exam session"
            value={filterSessionId}
            onValueChange={(val) => {
              setFilterSessionId(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All exam sessions' },
              ...sessions.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <SelectField
            label="Status"
            value={filterStatus}
            onValueChange={(val) => {
              setFilterStatus(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'draft', label: 'Draft' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'verified', label: 'Verified' },
              { value: 'approved', label: 'Approved' },
              { value: 'locked', label: 'Locked' },
            ]}
          />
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
        onRetry={loadSheets}
        emptyTitle="No grade sheets found"
        emptyDescription="Open a draft grade sheet for a course offering to begin entering marks."
        emptyAction={
          canEnterMarks ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Open grade sheet
            </Button>
          ) : undefined
        }
      />

      {/* Create / Open Draft Sheet Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Open grade sheet</DialogTitle>
            <DialogDescription>
              Select a course offering and exam session to open or resume a draft grade sheet.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateOrOpenSheet} className="space-y-4">
            <SelectField
              label="Course offering"
              required
              value={newOfferingId}
              onValueChange={setNewOfferingId}
              placeholder="Select course offering..."
              options={offerings.map((o) => ({
                value: o.id,
                label: o.course ? `${o.course.code} — ${o.course.title}` : o.id,
              }))}
            />
            <SelectField
              label="Exam session"
              value={newSessionId}
              onValueChange={setNewSessionId}
              placeholder="Select exam session (optional)..."
              options={sessions.map((s) => ({
                value: s.id,
                label: s.name,
              }))}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={creatingSheet} loadingText="Opening...">
                Open sheet
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Calculate GPA Modal */}
      <Dialog open={gpaOpen} onOpenChange={setGpaOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Calculate semester GPA & CGPA</DialogTitle>
            <DialogDescription>
              Compute semester GPA and cumulative CGPA from verified/approved grade sheets.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCalculateGpa} className="space-y-4">
            <SelectField
              label="Semester"
              required
              value={gpaSemesterId}
              onValueChange={setGpaSemesterId}
              placeholder="Select semester..."
              options={semesterOptions}
            />
            <SelectField
              label="Student scope"
              value={gpaStudentId}
              onValueChange={setGpaStudentId}
              options={[
                { value: 'all', label: 'All students in semester' },
                ...students.map((s) => ({
                  value: s.id,
                  label: `${s.registrationNo} — ${s.user?.fullName ?? 'Student'}`,
                })),
              ]}
            />

            {gpaResult && (
              <div className="rounded-card border border-status-approved-border bg-status-approved-bg/40 p-3 text-[13px]">
                <p className="font-semibold text-ink-primary">GPA calculation complete</p>
                {gpaResult.gpa !== undefined && (
                  <p className="mt-1 tabular-nums text-ink-secondary">
                    Semester GPA: <strong>{Number(gpaResult.gpa).toFixed(2)}</strong> · CGPA:{' '}
                    <strong>{Number(gpaResult.cgpa ?? 0).toFixed(2)}</strong> · Credits:{' '}
                    <strong>{gpaResult.totalCredits ?? 0}</strong>
                  </p>
                )}
                {gpaResult.calculatedCount !== undefined && (
                  <p className="mt-1 tabular-nums text-ink-secondary">
                    Processed {formatCount(gpaResult.calculatedCount)} student records.
                  </p>
                )}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setGpaOpen(false)}>
                Close
              </Button>
              <Button type="submit" isLoading={calculatingGpa} loadingText="Calculating...">
                <Calculator className="h-4 w-4" aria-hidden="true" />
                Calculate GPA
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
