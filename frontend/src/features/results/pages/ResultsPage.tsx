import * as React from 'react';
import { Link } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  GraduationCap,
  Send,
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
import { formatCount, formatDateTime, formatGpa } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, MetricCard } from '@/components/ui/Card';
import { SelectField } from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';

interface ExamSessionOption {
  id: string;
  name: string;
  status?: string;
  semesterId?: string;
}

interface ChecklistItem {
  code: string;
  label: string;
  description?: string;
  passed: boolean;
  fixHref?: string;
  fixLabel?: string;
}

interface ChecklistResponse {
  examSessionId: string;
  allPassed?: boolean;
  published?: boolean;
  publishedAt?: string | null;
  items: ChecklistItem[];
}

interface PublishedResultRow {
  id: string;
  studentId?: string;
  rawMark?: number | string | null;
  gradeLetter: string;
  gradePoints: number | string;
  credits?: number;
  publishedAt?: string | null;
  courseCode?: string;
  courseTitle?: string;
  semesterLabel?: string;
  student?: {
    id: string;
    registrationNo: string;
    user?: { id: string; fullName: string };
  };
  courseOffering?: {
    id: string;
    course?: { id: string; code: string; title: string; credits?: number };
    semester?: {
      semesterNumber: number;
      academicYear?: { yearLabel: string };
    };
  };
}

interface MyResultsResponse {
  gpa?: number | string | null;
  cgpa?: number | string | null;
  totalCredits?: number;
  results: PublishedResultRow[];
}

const DEFAULT_CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    code: 'GRADE_SHEETS_APPROVED',
    label: 'All grade sheets approved and locked',
    description: 'Every course offering in this session must have an approved, locked grade sheet.',
    passed: false,
    fixHref: '/verification',
    fixLabel: 'Review verification queue',
  },
  {
    code: 'GPA_CALCULATED',
    label: 'Semester GPA & CGPA calculated',
    description: 'GPA and cumulative CGPA snapshots must be computed for all enrolled students.',
    passed: false,
    fixHref: '/grading',
    fixLabel: 'Open grading',
  },
  {
    code: 'NO_PENDING_CORRECTIONS',
    label: 'No pending post-lock corrections',
    description: 'All grade correction requests must be resolved before publication.',
    passed: false,
    fixHref: '/verification',
    fixLabel: 'Check corrections',
  },
  {
    code: 'ATTENDANCE_FINALIZED',
    label: 'Attendance & exam conduct finalized',
    description: 'All exam hall attendance and incident logs for this session are closed.',
    passed: false,
    fixHref: '/conduct',
    fixLabel: 'Review conduct',
  },
  {
    code: 'MODERATION_COMPLETE',
    label: 'Internal & external moderation verified',
    description: 'Required Head of Department and Head of Examinations sign-offs recorded.',
    passed: false,
    fixHref: '/verification',
    fixLabel: 'View sign-offs',
  },
];

function getCourseCode(row: PublishedResultRow): string {
  return row.courseOffering?.course?.code ?? row.courseCode ?? '—';
}

function getCourseTitle(row: PublishedResultRow): string {
  return row.courseOffering?.course?.title ?? row.courseTitle ?? '—';
}

function getSemesterText(row: PublishedResultRow): string {
  if (row.semesterLabel) return row.semesterLabel;
  const sem = row.courseOffering?.semester;
  if (!sem) return '—';
  const yr = sem.academicYear?.yearLabel ?? '';
  return yr ? `${yr} · Sem ${sem.semesterNumber}` : `Semester ${sem.semesterNumber}`;
}

export function ResultsPage() {
  const { hasPermission, hasRole } = useAuth();
  const { success, error: showError } = useToast();

  const canPublish = hasPermission(PERMISSIONS.RESULT_PUBLISH);
  const canViewSessionResults =
    canPublish ||
    hasPermission(PERMISSIONS.GRADE_APPROVE) ||
    hasPermission(PERMISSIONS.GRADE_VERIFY);
  const isStudent = hasRole('STUDENT');

  const [activeTab, setActiveTab] = React.useState<string>(
    canViewSessionResults ? 'publication' : 'my-results',
  );

  // Staff / HoE state
  const [sessions, setSessions] = React.useState<ExamSessionOption[]>([]);
  const [selectedSessionId, setSelectedSessionId] = React.useState<string>('');
  const [checklist, setChecklist] = React.useState<ChecklistResponse | null>(null);
  const [checklistLoading, setChecklistLoading] = React.useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);

  const [sessionRows, setSessionRows] = React.useState<PublishedResultRow[]>([]);
  const [sessionTotal, setSessionTotal] = React.useState(0);
  const [sessionPage, setSessionPage] = React.useState(1);
  const [sessionLoading, setSessionLoading] = React.useState(false);
  const [sessionError, setSessionError] = React.useState<string | null>(null);

  // Student state
  const [myResults, setMyResults] = React.useState<PublishedResultRow[]>([]);
  const [myGpa, setMyGpa] = React.useState<number | null>(null);
  const [myCgpa, setMyCgpa] = React.useState<number | null>(null);
  const [myCredits, setMyCredits] = React.useState<number>(0);
  const [myLoading, setMyLoading] = React.useState(false);
  const [myError, setMyError] = React.useState<string | null>(null);

  const loadSessions = React.useCallback(async () => {
    if (!canViewSessionResults) return;
    try {
      const res = await apiGet<PaginatedResponse<ExamSessionOption> | ExamSessionOption[]>(
        `/api/v1/exam-sessions${buildQuery({ page: 1, pageSize: 50 })}`,
      );
      const list = Array.isArray(res) ? res : res.items ?? [];
      setSessions(list);
      if (list.length > 0 && !selectedSessionId) {
        setSelectedSessionId(list[0].id);
      }
    } catch {
      // Non-blocking: user can still view student results if applicable
    }
  }, [canViewSessionResults, selectedSessionId]);

  const loadChecklistAndSession = React.useCallback(async () => {
    if (!canViewSessionResults || !selectedSessionId) return;
    setChecklistLoading(true);
    setSessionLoading(true);
    setSessionError(null);
    try {
      const [clRes, sessRes] = await Promise.allSettled([
        apiGet<ChecklistResponse>(`/api/v1/results/checklist/${selectedSessionId}`),
        apiGet<PaginatedResponse<PublishedResultRow> | PublishedResultRow[]>(
          `/api/v1/results/session/${selectedSessionId}${buildQuery({
            page: sessionPage,
            pageSize: 25,
          })}`,
        ),
      ]);

      if (clRes.status === 'fulfilled') {
        setChecklist(clRes.value);
      } else {
        setChecklist({
          examSessionId: selectedSessionId,
          allPassed: false,
          items: DEFAULT_CHECKLIST_ITEMS,
        });
      }

      if (sessRes.status === 'fulfilled') {
        const val = sessRes.value;
        if (Array.isArray(val)) {
          setSessionRows(val);
          setSessionTotal(val.length);
        } else {
          setSessionRows(val.items ?? []);
          setSessionTotal(val.total ?? 0);
        }
      } else {
        setSessionRows([]);
        setSessionTotal(0);
        setSessionError('Unable to load session results.');
      }
    } finally {
      setChecklistLoading(false);
      setSessionLoading(false);
    }
  }, [canViewSessionResults, selectedSessionId, sessionPage]);

  const loadMyResults = React.useCallback(async () => {
    setMyLoading(true);
    setMyError(null);
    try {
      const res = await apiGet<MyResultsResponse | PublishedResultRow[]>('/api/v1/results/my');
      if (Array.isArray(res)) {
        setMyResults(res);
        setMyGpa(null);
        setMyCgpa(null);
        setMyCredits(
          res.reduce((acc, r) => acc + (r.credits ?? r.courseOffering?.course?.credits ?? 0), 0),
        );
      } else {
        const rows = res.results ?? [];
        setMyResults(rows);
        setMyGpa(res.gpa !== null && res.gpa !== undefined ? Number(res.gpa) : null);
        setMyCgpa(res.cgpa !== null && res.cgpa !== undefined ? Number(res.cgpa) : null);
        setMyCredits(
          res.totalCredits ??
            rows.reduce((acc, r) => acc + (r.credits ?? r.courseOffering?.course?.credits ?? 0), 0),
        );
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to load your published results.';
      setMyError(msg);
      setMyResults([]);
    } finally {
      setMyLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  React.useEffect(() => {
    if (canViewSessionResults && selectedSessionId) {
      void loadChecklistAndSession();
    }
  }, [canViewSessionResults, selectedSessionId, loadChecklistAndSession]);

  React.useEffect(() => {
    if (isStudent || activeTab === 'my-results') {
      void loadMyResults();
    }
  }, [isStudent, activeTab, loadMyResults]);

  const checklistItems = checklist?.items?.length ? checklist.items : DEFAULT_CHECKLIST_ITEMS;
  const allPassed =
    checklist?.allPassed ?? checklistItems.every((item) => item.passed);
  const passedCount = checklistItems.filter((item) => item.passed).length;

  const handlePublish = async () => {
    if (!selectedSessionId) return;
    setPublishing(true);
    try {
      await apiPost('/api/v1/results/publish', { examSessionId: selectedSessionId });
      success('Results published', 'Students can now view their official grades and GPA.');
      setPublishConfirmOpen(false);
      await loadChecklistAndSession();
    } catch (err) {
      showError(
        'Publication failed',
        err instanceof ApiError ? err.message : 'Unable to publish results for this session.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const sessionColumns = React.useMemo<ColumnDef<PublishedResultRow, unknown>[]>(
    () => [
      {
        id: 'student',
        header: 'Student',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-ink-primary">
              {row.original.student?.user?.fullName ?? '—'}
            </div>
            <div className="text-[12px] text-ink-secondary tabular-nums">
              {row.original.student?.registrationNo ?? '—'}
            </div>
          </div>
        ),
      },
      {
        id: 'course',
        header: 'Course',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-ink-primary">{getCourseCode(row.original)}</div>
            <div className="text-[12px] text-ink-secondary truncate max-w-[240px]">
              {getCourseTitle(row.original)}
            </div>
          </div>
        ),
      },
      {
        id: 'mark',
        header: 'Mark',
        cell: ({ row }) => (
          <span className="tabular-nums text-ink-primary">
            {row.original.rawMark !== null && row.original.rawMark !== undefined
              ? row.original.rawMark
              : '—'}
          </span>
        ),
      },
      {
        id: 'grade',
        header: 'Grade',
        cell: ({ row }) => (
          <Badge variant="verified">{row.original.gradeLetter || '—'}</Badge>
        ),
      },
      {
        id: 'points',
        header: 'Grade points',
        cell: ({ row }) => (
          <span className="tabular-nums text-ink-primary">
            {Number(row.original.gradePoints ?? 0).toFixed(2)}
          </span>
        ),
      },
      {
        id: 'publishedAt',
        header: 'Published',
        cell: ({ row }) => (
          <span className="text-ink-secondary">
            {formatDateTime(row.original.publishedAt)}
          </span>
        ),
      },
    ],
    [],
  );

  const myColumns = React.useMemo<ColumnDef<PublishedResultRow, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-ink-primary">{getCourseCode(row.original)}</div>
            <div className="text-[12px] text-ink-secondary">{getCourseTitle(row.original)}</div>
          </div>
        ),
      },
      {
        id: 'semester',
        header: 'Semester',
        cell: ({ row }) => (
          <span className="text-ink-secondary">{getSemesterText(row.original)}</span>
        ),
      },
      {
        id: 'credits',
        header: 'Credits',
        cell: ({ row }) => (
          <span className="tabular-nums text-ink-primary">
            {row.original.credits ?? row.original.courseOffering?.course?.credits ?? '—'}
          </span>
        ),
      },
      {
        id: 'grade',
        header: 'Grade',
        cell: ({ row }) => <Badge variant="approved">{row.original.gradeLetter}</Badge>,
      },
      {
        id: 'points',
        header: 'Grade points',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium text-ink-primary">
            {Number(row.original.gradePoints ?? 0).toFixed(2)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Link to={`/appeals?resultId=${encodeURIComponent(row.original.id)}`}>
              <Button variant="ghost" size="sm">
                Appeal result
              </Button>
            </Link>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examination results"
        description={
          canViewSessionResults
            ? 'Verify the 5-item publication checklist and release official session results.'
            : 'View your published course grades, semester GPA, and cumulative CGPA.'
        }
        action={
          canPublish && activeTab === 'publication' ? (
            <Button
              onClick={() => setPublishConfirmOpen(true)}
              disabled={!selectedSessionId || !allPassed || checklist?.published || checklistLoading}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {checklist?.published ? 'Results published' : 'Publish results'}
            </Button>
          ) : undefined
        }
      />

      {canViewSessionResults ? (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="publication">Publication checklist & ledger</TabsTrigger>
            <TabsTrigger value="my-results">My results</TabsTrigger>
          </TabsList>

          <TabsContent value="publication" className="space-y-6">
            <Card>
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="w-full sm:max-w-sm">
                  <SelectField
                    label="Examination session"
                    value={selectedSessionId}
                    onValueChange={(val) => {
                      setSelectedSessionId(val);
                      setSessionPage(1);
                    }}
                    placeholder="Select an exam session"
                    options={sessions.map((s) => ({
                      value: s.id,
                      label: s.name,
                    }))}
                  />
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge
                    status={checklist?.published ? 'published' : allPassed ? 'verified' : 'pending'}
                  />
                  <span className="text-[13px] text-ink-secondary tabular-nums">
                    {passedCount} of {checklistItems.length} checks passed
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle>Pre-publication checklist</CardTitle>
                  <p className="mt-1 text-[13px] text-ink-secondary">
                    All five verification gates must pass before the Head of Examinations can publish results.
                  </p>
                </div>
                <ClipboardCheck className="h-5 w-5 text-brand-primary" aria-hidden="true" />
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {checklistItems.map((item) => (
                  <div
                    key={item.code}
                    className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      {item.passed ? (
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-status-approved"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="mt-0.5 h-5 w-5 shrink-0 text-status-rejected"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="text-[14px] font-medium text-ink-primary">{item.label}</p>
                        {item.description && (
                          <p className="text-[12px] text-ink-secondary">{item.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pl-8 sm:pl-0">
                      <Badge variant={item.passed ? 'approved' : 'rejected'}>
                        {item.passed ? 'Passed' : 'Action required'}
                      </Badge>
                      {!item.passed && item.fixHref && (
                        <Link
                          to={item.fixHref}
                          className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-primary hover:underline"
                        >
                          <span>{item.fixLabel ?? 'Resolve'}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <DataTable
              columns={sessionColumns}
              data={sessionRows}
              total={sessionTotal}
              page={sessionPage}
              onPageChange={setSessionPage}
              isLoading={sessionLoading}
              error={sessionError}
              onRetry={loadChecklistAndSession}
              emptyTitle="No session results yet"
              emptyDescription="Select an examination session with approved grade sheets to inspect results."
              getRowId={(r) => r.id}
            />
          </TabsContent>

          <TabsContent value="my-results" className="space-y-6">
            <StudentResultsSection
              results={myResults}
              gpa={myGpa}
              cgpa={myCgpa}
              credits={myCredits}
              isLoading={myLoading}
              error={myError}
              onRetry={loadMyResults}
              columns={myColumns}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <StudentResultsSection
          results={myResults}
          gpa={myGpa}
          cgpa={myCgpa}
          credits={myCredits}
          isLoading={myLoading}
          error={myError}
          onRetry={loadMyResults}
          columns={myColumns}
        />
      )}

      <ConfirmDialog
        open={publishConfirmOpen}
        onOpenChange={setPublishConfirmOpen}
        title="Publish examination results"
        description="Publishing makes all verified grades and GPA calculations visible to students and enables result appeals and official transcripts. This action is logged in the audit trail."
        confirmLabel="Publish results"
        isLoading={publishing}
        onConfirm={handlePublish}
      />
    </div>
  );
}

interface StudentResultsSectionProps {
  results: PublishedResultRow[];
  gpa: number | null;
  cgpa: number | null;
  credits: number;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  columns: ColumnDef<PublishedResultRow, unknown>[];
}

function StudentResultsSection({
  results,
  gpa,
  cgpa,
  credits,
  isLoading,
  error,
  onRetry,
  columns,
}: StudentResultsSectionProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Semester GPA"
          value={gpa !== null ? formatGpa(gpa) : '—'}
          detail="Latest published semester"
          icon={<Award className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Cumulative CGPA"
          value={cgpa !== null ? formatGpa(cgpa) : '—'}
          detail="Across all semesters"
          icon={<GraduationCap className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Credits earned"
          value={formatCount(credits)}
          detail="Published course credits"
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Published courses"
          value={formatCount(results.length)}
          detail="Official released grades"
          icon={<ClipboardCheck className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <DataTable
        columns={columns}
        data={results}
        total={results.length}
        page={1}
        pageSize={50}
        onPageChange={() => {}}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        emptyTitle="No published results"
        emptyDescription="Your official examination results will appear here once published by the Examinations Division."
        getRowId={(r) => r.id}
      />
    </div>
  );
}
