import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  History,
  Printer,
  ShieldCheck,
  Upload,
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

interface PaperReviewRecord {
  id: string;
  decision: 'approved' | 'changes_requested' | string;
  comment?: string | null;
  createdAt: string;
  reviewer?: {
    id: string;
    fullName: string;
    email?: string;
  };
}

interface PaperApprovalRecord {
  id: string;
  decision: string;
  comment?: string | null;
  createdAt: string;
  approver?: {
    id: string;
    fullName: string;
    email?: string;
  };
}

interface PaperVersionRecord {
  id: string;
  versionNo: number;
  fileKey: string;
  checksum: string;
  submittedAt: string;
  submitter?: {
    id: string;
    fullName: string;
    email?: string;
  };
  reviews?: PaperReviewRecord[];
  approvals?: PaperApprovalRecord[];
}

interface PrintAuthorisationRecord {
  id: string;
  quantity: number;
  authorisedAt: string;
  authoriser?: {
    id: string;
    fullName: string;
    email?: string;
  };
}

interface QuestionPaperRecord {
  id: string;
  courseOfferingId: string;
  examScheduleId: string;
  status:
    | 'draft'
    | 'submitted'
    | 'under_review'
    | 'changes_requested'
    | 'approved'
    | 'rejected'
    | 'printed'
    | string;
  createdAt: string;
  updatedAt: string;
  courseOffering?: {
    id: string;
    course?: {
      id: string;
      code: string;
      title: string;
    };
    semester?: {
      semesterNumber: number;
      academicYear?: { yearLabel: string };
    };
  };
  examSchedule?: {
    id: string;
    startsAt: string;
    endsAt: string;
    examSession?: { id: string; name: string };
  };
  versions?: PaperVersionRecord[];
  printAuthorisations?: PrintAuthorisationRecord[];
}

interface PastPaperRecord {
  id: string;
  courseId: string;
  year: number;
  versionNo: number;
  fileKey: string;
  createdAt: string;
  course?: {
    id: string;
    code: string;
    title: string;
  };
  uploader?: {
    id: string;
    fullName: string;
  };
}

interface CourseOfferingOption {
  id: string;
  course?: { id: string; code: string; title: string };
  semester?: {
    semesterNumber: number;
    academicYear?: { yearLabel: string };
  };
}

interface ExamScheduleOption {
  id: string;
  courseOfferingId: string;
  startsAt: string;
  examSession?: { name: string };
  courseOffering?: {
    course?: { code: string; title: string };
  };
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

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

async function computeFileChecksum(file: File): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `sha256-${file.name}-${file.size}-${Date.now()}`;
}

export function PapersPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canSubmit = hasPermission(PERMISSIONS.PAPER_SUBMIT);
  const canReview = hasPermission(PERMISSIONS.PAPER_REVIEW);
  const canApprove = hasPermission(PERMISSIONS.PAPER_APPROVE);
  const canPrintAuthorise = hasPermission(PERMISSIONS.PAPER_PRINT_AUTHORIZE);

  const [activeTab, setActiveTab] = React.useState<'papers' | 'past-papers'>('papers');

  // Question Papers state
  const [papers, setPapers] = React.useState<QuestionPaperRecord[]>([]);
  const [papersTotal, setPapersTotal] = React.useState(0);
  const [papersPage, setPapersPage] = React.useState(1);
  const [papersLoading, setPapersLoading] = React.useState(true);
  const [papersError, setPapersError] = React.useState<string | null>(null);
  const [filterOfferingId, setFilterOfferingId] = React.useState('all');
  const [filterStatus, setFilterStatus] = React.useState('all');

  // Past Papers state
  const [pastPapers, setPastPapers] = React.useState<PastPaperRecord[]>([]);
  const [pastTotal, setPastTotal] = React.useState(0);
  const [pastPage, setPastPage] = React.useState(1);
  const [pastLoading, setPastLoading] = React.useState(false);
  const [pastError, setPastError] = React.useState<string | null>(null);
  const [pastYearFilter, setPastYearFilter] = React.useState('');

  // Dropdown options
  const [offerings, setOfferings] = React.useState<CourseOfferingOption[]>([]);
  const [schedules, setSchedules] = React.useState<ExamScheduleOption[]>([]);

  // Submit / New Version modal
  const [submitOpen, setSubmitOpen] = React.useState(false);
  const [targetPaperForVersion, setTargetPaperForVersion] =
    React.useState<QuestionPaperRecord | null>(null);
  const [formOfferingId, setFormOfferingId] = React.useState('');
  const [formScheduleId, setFormScheduleId] = React.useState('');
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [fileKeyInput, setFileKeyInput] = React.useState('');
  const [checksumInput, setChecksumInput] = React.useState('');
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [submittingPaper, setSubmittingPaper] = React.useState(false);

  // Review modal (HoD / Internal Examiner)
  const [reviewPaper, setReviewPaper] = React.useState<QuestionPaperRecord | null>(null);
  const [reviewDecision, setReviewDecision] = React.useState<'approved' | 'changes_requested'>(
    'approved',
  );
  const [reviewComment, setReviewComment] = React.useState('');
  const [submittingReview, setSubmittingReview] = React.useState(false);

  // HoE Approve modal
  const [approvePaper, setApprovePaper] = React.useState<QuestionPaperRecord | null>(null);
  const [approveComment, setApproveComment] = React.useState('');
  const [submittingApprove, setSubmittingApprove] = React.useState(false);

  // Print Authorise modal
  const [printPaper, setPrintPaper] = React.useState<QuestionPaperRecord | null>(null);
  const [printQuantity, setPrintQuantity] = React.useState('50');
  const [submittingPrint, setSubmittingPrint] = React.useState(false);

  // Detail modal
  const [detailPaper, setDetailPaper] = React.useState<QuestionPaperRecord | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  const loadOptions = React.useCallback(async () => {
    try {
      const [offeringsRes, schedulesRes] = await Promise.all([
        apiGet<PaginatedResponse<CourseOfferingOption>>('/api/v1/course-offerings?pageSize=100'),
        apiGet<PaginatedResponse<ExamScheduleOption>>('/api/v1/exam-schedules?pageSize=100'),
      ]);
      setOfferings(normalizeList(offeringsRes).items);
      setSchedules(normalizeList(schedulesRes).items);
    } catch {
      // Dropdowns remain empty if user lacks read permission for offerings/schedules
    }
  }, []);

  const loadPapers = React.useCallback(async () => {
    setPapersLoading(true);
    setPapersError(null);
    try {
      const qs = buildQuery({
        page: papersPage,
        pageSize: 25,
        courseOfferingId: filterOfferingId === 'all' ? undefined : filterOfferingId,
        status: filterStatus === 'all' ? undefined : filterStatus,
      });
      const res = await apiGet<PaginatedResponse<QuestionPaperRecord>>(`/api/v1/papers${qs}`);
      const { items, total } = normalizeList(res);
      setPapers(items);
      setPapersTotal(total);
    } catch (err) {
      setPapersError(
        err instanceof ApiError ? err.message : 'Unable to load question papers.',
      );
    } finally {
      setPapersLoading(false);
    }
  }, [papersPage, filterOfferingId, filterStatus]);

  const loadPastPapers = React.useCallback(async () => {
    setPastLoading(true);
    setPastError(null);
    try {
      const qs = buildQuery({
        page: pastPage,
        pageSize: 25,
        year: pastYearFilter.trim() ? Number(pastYearFilter.trim()) : undefined,
      });
      const res = await apiGet<PaginatedResponse<PastPaperRecord>>(`/api/v1/past-papers${qs}`);
      const { items, total } = normalizeList(res);
      setPastPapers(items);
      setPastTotal(total);
    } catch (err) {
      setPastError(err instanceof ApiError ? err.message : 'Unable to load past papers.');
    } finally {
      setPastLoading(false);
    }
  }, [pastPage, pastYearFilter]);

  React.useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  React.useEffect(() => {
    void loadPapers();
  }, [loadPapers]);

  React.useEffect(() => {
    if (activeTab === 'past-papers') {
      void loadPastPapers();
    }
  }, [activeTab, loadPastPapers]);

  const openSubmitNewModal = () => {
    setTargetPaperForVersion(null);
    setFormOfferingId(offerings[0]?.id ?? '');
    setFormScheduleId('');
    setSelectedFile(null);
    setFileKeyInput('');
    setChecksumInput('');
    setFileError(null);
    setSubmitOpen(true);
  };

  const openNewVersionModal = (paper: QuestionPaperRecord) => {
    setTargetPaperForVersion(paper);
    setFormOfferingId(paper.courseOfferingId);
    setFormScheduleId(paper.examScheduleId);
    setSelectedFile(null);
    setFileKeyInput('');
    setChecksumInput('');
    setFileError(null);
    setSubmitOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setFileError(null);
    setSelectedFile(file);
    if (!file) {
      setFileKeyInput('');
      setChecksumInput('');
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    const validType =
      ALLOWED_MIME_TYPES.has(file.type) || ext === 'pdf' || ext === 'docx';

    if (!validType) {
      setFileError('Only PDF or DOCX files are accepted.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError('File exceeds the 10 MB maximum size limit.');
      setSelectedFile(null);
      return;
    }

    setFileKeyInput(`papers/${Date.now()}-${file.name.replace(/\s+/g, '_')}`);
    const hash = await computeFileChecksum(file);
    setChecksumInput(hash);
  };

  const handleSubmitPaper = async (e: React.FormEvent) => {
    e.preventDefault();
    setFileError(null);

    if (!selectedFile && !fileKeyInput.trim()) {
      setFileError('Select a PDF or DOCX question paper file (max 10 MB).');
      return;
    }

    const fileName = selectedFile?.name ?? fileKeyInput.trim();
    const mimeType =
      selectedFile?.type ||
      (fileName.toLowerCase().endsWith('.docx')
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/pdf');
    const fileSize = selectedFile?.size ?? 1024;

    if (fileSize > MAX_FILE_SIZE_BYTES) {
      setFileError('File exceeds the 10 MB maximum size limit.');
      return;
    }

    const payload = {
      fileKey: fileKeyInput.trim() || `papers/${Date.now()}-${fileName}`,
      checksum: checksumInput.trim() || `sha256-${Date.now()}`,
      fileName,
      mimeType,
      fileSize,
    };

    setSubmittingPaper(true);
    try {
      if (targetPaperForVersion) {
        await apiPost(`/api/v1/papers/${targetPaperForVersion.id}/versions`, payload);
        toast.success('New paper version submitted');
      } else {
        if (!formOfferingId || !formScheduleId) {
          setFileError('Select both a course offering and an exam schedule.');
          setSubmittingPaper(false);
          return;
        }
        await apiPost('/api/v1/papers', {
          courseOfferingId: formOfferingId,
          examScheduleId: formScheduleId,
          ...payload,
        });
        toast.success('Question paper submitted');
      }
      setSubmitOpen(false);
      await loadPapers();
    } catch (err) {
      toast.error(
        'Submission failed',
        err instanceof ApiError ? err.message : 'Could not submit question paper.',
      );
    } finally {
      setSubmittingPaper(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewPaper) return;
    setSubmittingReview(true);
    try {
      await apiPost(`/api/v1/papers/${reviewPaper.id}/review`, {
        decision: reviewDecision,
        comment: reviewComment.trim() || undefined,
      });
      toast.success(
        reviewDecision === 'approved' ? 'Paper review approved' : 'Changes requested',
      );
      setReviewPaper(null);
      setReviewComment('');
      await loadPapers();
    } catch (err) {
      toast.error(
        'Review failed',
        err instanceof ApiError ? err.message : 'Could not record review.',
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleApprovePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvePaper) return;
    setSubmittingApprove(true);
    try {
      await apiPost(`/api/v1/papers/${approvePaper.id}/approve`, {
        comment: approveComment.trim() || undefined,
      });
      toast.success('Question paper approved by Head of Examinations');
      setApprovePaper(null);
      setApproveComment('');
      await loadPapers();
    } catch (err) {
      toast.error(
        'Approval failed',
        err instanceof ApiError ? err.message : 'Could not approve question paper.',
      );
    } finally {
      setSubmittingApprove(false);
    }
  };

  const handlePrintAuthorise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!printPaper) return;
    const qty = Number(printQuantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Invalid quantity', 'Enter a positive whole number of copies.');
      return;
    }

    setSubmittingPrint(true);
    try {
      await apiPost(`/api/v1/papers/${printPaper.id}/print-authorise`, {
        quantity: qty,
      });
      toast.success('Print authorisation issued', `${formatCount(qty)} copies authorised.`);
      setPrintPaper(null);
      await loadPapers();
    } catch (err) {
      toast.error(
        'Print authorisation failed',
        err instanceof ApiError ? err.message : 'Could not authorise printing.',
      );
    } finally {
      setSubmittingPrint(false);
    }
  };

  const openPaperDetails = async (paper: QuestionPaperRecord) => {
    setDetailPaper(paper);
    setDetailLoading(true);
    try {
      const full = await apiGet<QuestionPaperRecord>(`/api/v1/papers/${paper.id}`);
      setDetailPaper(full);
    } catch {
      // Keep summary data if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const filteredSchedulesForOffering = React.useMemo(() => {
    if (!formOfferingId) return schedules;
    const matches = schedules.filter((s) => s.courseOfferingId === formOfferingId);
    return matches.length > 0 ? matches : schedules;
  }, [schedules, formOfferingId]);

  const summaryCounts = React.useMemo(() => {
    let underReview = 0;
    let approved = 0;
    let printed = 0;
    for (const p of papers) {
      if (p.status === 'submitted' || p.status === 'under_review') underReview += 1;
      if (p.status === 'approved') approved += 1;
      if (p.status === 'printed') printed += 1;
    }
    return { underReview, approved, printed };
  }, [papers]);

  const paperColumns = React.useMemo<ColumnDef<QuestionPaperRecord, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course & Offering',
        cell: ({ row }) => {
          const course = row.original.courseOffering?.course;
          const sem = row.original.courseOffering?.semester;
          return (
            <div className="min-w-0">
              <p className="font-medium text-ink-primary">
                {course ? `${course.code} — ${course.title}` : row.original.courseOfferingId}
              </p>
              {sem && (
                <p className="text-[12px] text-ink-secondary">
                  {sem.academicYear?.yearLabel ?? 'Academic Year'} · Semester {sem.semesterNumber}
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: 'schedule',
        header: 'Exam Schedule',
        cell: ({ row }) => {
          const sched = row.original.examSchedule;
          return (
            <div>
              <p className="text-[13px] text-ink-primary">
                {sched?.examSession?.name ?? 'Exam Session'}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {sched?.startsAt ? formatDateTime(sched.startsAt) : row.original.examScheduleId}
              </p>
            </div>
          );
        },
      },
      {
        id: 'version',
        header: 'Latest Version',
        cell: ({ row }) => {
          const versions = row.original.versions ?? [];
          const latest = versions[0];
          return latest ? (
            <div>
              <p className="font-medium text-ink-primary">v{latest.versionNo}</p>
              <p className="max-w-[180px] truncate text-[12px] text-ink-secondary">
                {latest.fileKey}
              </p>
            </div>
          ) : (
            <span className="text-ink-muted">—</span>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'printAuth',
        header: 'Print Auth',
        cell: ({ row }) => {
          const auths = row.original.printAuthorisations ?? [];
          if (auths.length === 0) {
            return <span className="text-[12px] text-ink-muted">Not authorised</span>;
          }
          const totalQty = auths.reduce((acc, item) => acc + item.quantity, 0);
          return <Badge variant="verified">{formatCount(totalQty)} copies</Badge>;
        },
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const paper = row.original;
          const canUploadVersion =
            canSubmit && paper.status !== 'printed' && paper.status !== 'approved';
          const canReviewPaper =
            canReview &&
            (paper.status === 'submitted' ||
              paper.status === 'under_review' ||
              paper.status === 'changes_requested');
          const canApprovePaper =
            canApprove &&
            paper.status !== 'approved' &&
            paper.status !== 'printed';
          const canPrintPaper =
            canPrintAuthorise &&
            (paper.status === 'approved' || paper.status === 'printed');

          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void openPaperDetails(paper)}
                title="View version history and reviews"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Details</span>
              </Button>
              {canUploadVersion && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openNewVersionModal(paper)}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New version</span>
                </Button>
              )}
              {canReviewPaper && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setReviewPaper(paper);
                    setReviewDecision('approved');
                    setReviewComment('');
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Review</span>
                </Button>
              )}
              {canApprovePaper && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setApprovePaper(paper);
                    setApproveComment('');
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>HoE Approve</span>
                </Button>
              )}
              {canPrintPaper && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPrintPaper(paper);
                    setPrintQuantity('50');
                  }}
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print Auth</span>
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [canSubmit, canReview, canApprove, canPrintAuthorise],
  );

  const pastColumns = React.useMemo<ColumnDef<PastPaperRecord, unknown>[]>(
    () => [
      {
        id: 'course',
        header: 'Course',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-ink-primary">
              {row.original.course
                ? `${row.original.course.code} — ${row.original.course.title}`
                : row.original.courseId}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'year',
        header: 'Year',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium text-ink-primary">
            {row.original.year}
          </span>
        ),
      },
      {
        accessorKey: 'versionNo',
        header: 'Version',
        cell: ({ row }) => <span>v{row.original.versionNo}</span>,
      },
      {
        accessorKey: 'fileKey',
        header: 'Archive File',
        cell: ({ row }) => (
          <span className="font-mono text-[12px] text-ink-secondary">
            {row.original.fileKey}
          </span>
        ),
      },
      {
        id: 'uploadedBy',
        header: 'Archived By',
        cell: ({ row }) => (
          <span className="text-ink-secondary">
            {row.original.uploader?.fullName ?? 'Examinations Division'}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Archived At',
        cell: ({ row }) => (
          <span className="text-ink-secondary">{formatDateTime(row.original.createdAt)}</span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Question Papers"
        description="Submit question paper versions, record HoD and Internal Examiner reviews, issue HoE approvals, and authorise printing."
        action={
          canSubmit ? (
            <Button onClick={openSubmitNewModal}>
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>Submit paper</span>
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total question papers"
          value={formatCount(papersTotal)}
          icon={<FileText className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Awaiting review"
          value={formatCount(summaryCounts.underReview)}
          detail="Submitted or under review"
          icon={<History className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="HoE approved"
          value={formatCount(summaryCounts.approved)}
          detail="Ready for print authorisation"
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Print authorised"
          value={formatCount(summaryCounts.printed)}
          detail="Authorised by Exam Officer"
          icon={<Printer className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'papers' | 'past-papers')}
      >
        <TabsList>
          <TabsTrigger value="papers">Question Papers</TabsTrigger>
          <TabsTrigger value="past-papers">Past Papers Archive</TabsTrigger>
        </TabsList>

        <TabsContent value="papers" className="space-y-4">
          <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <SelectField
                label="Course offering"
                value={filterOfferingId}
                onValueChange={(val) => {
                  setFilterOfferingId(val);
                  setPapersPage(1);
                }}
                options={[
                  { value: 'all', label: 'All course offerings' },
                  ...offerings.map((o) => ({
                    value: o.id,
                    label: o.course
                      ? `${o.course.code} — ${o.course.title}`
                      : o.id,
                  })),
                ]}
              />
              <SelectField
                label="Paper status"
                value={filterStatus}
                onValueChange={(val) => {
                  setFilterStatus(val);
                  setPapersPage(1);
                }}
                options={[
                  { value: 'all', label: 'All statuses' },
                  { value: 'submitted', label: 'Submitted' },
                  { value: 'under_review', label: 'Under review' },
                  { value: 'changes_requested', label: 'Changes requested' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'printed', label: 'Printed' },
                  { value: 'rejected', label: 'Rejected' },
                ]}
              />
            </div>
          </Card>

          <DataTable
            columns={paperColumns}
            data={papers}
            total={papersTotal}
            page={papersPage}
            onPageChange={setPapersPage}
            isLoading={papersLoading}
            error={papersError}
            onRetry={() => void loadPapers()}
            getRowId={(r) => r.id}
            emptyTitle="No question papers found"
            emptyDescription="Submit a new question paper or adjust your filters."
            emptyAction={
              canSubmit ? (
                <Button onClick={openSubmitNewModal}>
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  <span>Submit paper</span>
                </Button>
              ) : undefined
            }
          />
        </TabsContent>

        <TabsContent value="past-papers" className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="w-full sm:max-w-xs">
                <Input
                  label="Filter by year"
                  type="number"
                  placeholder="e.g. 2025"
                  value={pastYearFilter}
                  onChange={(e) => {
                    setPastYearFilter(e.target.value);
                    setPastPage(1);
                  }}
                />
              </div>
              <Button variant="outline" onClick={() => void loadPastPapers()}>
                Refresh archive
              </Button>
            </div>
          </Card>

          <DataTable
            columns={pastColumns}
            data={pastPapers}
            total={pastTotal}
            page={pastPage}
            onPageChange={setPastPage}
            isLoading={pastLoading}
            error={pastError}
            onRetry={() => void loadPastPapers()}
            getRowId={(r) => r.id}
            emptyTitle="No past papers archived"
            emptyDescription="Archived question papers from completed examination sessions will appear here."
          />
        </TabsContent>
      </Tabs>

      {/* Submit Paper / New Version Modal */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {targetPaperForVersion
                ? 'Submit new paper version'
                : 'Submit question paper'}
            </DialogTitle>
            <DialogDescription>
              {targetPaperForVersion
                ? `Upload a revised PDF or DOCX version for ${
                    targetPaperForVersion.courseOffering?.course?.code ?? 'this paper'
                  }.`
                : 'Upload v1 of a question paper (PDF or DOCX, maximum 10 MB).'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleSubmitPaper(e)} className="space-y-4">
            {!targetPaperForVersion && (
              <>
                <SelectField
                  label="Course offering"
                  required
                  value={formOfferingId}
                  onValueChange={setFormOfferingId}
                  placeholder="Select course offering"
                  options={offerings.map((o) => ({
                    value: o.id,
                    label: o.course
                      ? `${o.course.code} — ${o.course.title}`
                      : o.id,
                  }))}
                />
                <SelectField
                  label="Exam schedule"
                  required
                  value={formScheduleId}
                  onValueChange={setFormScheduleId}
                  placeholder="Select exam schedule"
                  options={filteredSchedulesForOffering.map((s) => ({
                    value: s.id,
                    label: `${s.examSession?.name ?? 'Session'} · ${
                      s.courseOffering?.course?.code ?? ''
                    } (${formatDateTime(s.startsAt)})`,
                  }))}
                />
              </>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="paper-file-input"
                className="block text-[13px] font-medium text-ink-primary"
              >
                Question paper file (PDF / DOCX, max 10 MB){' '}
                <span className="text-status-rejected" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="paper-file-input"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => void handleFileChange(e)}
                className="block w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[13px] text-ink-primary file:mr-3 file:rounded-control file:border-0 file:bg-brand-primary-light file:px-3 file:py-1 file:text-[12px] file:font-medium file:text-brand-primary"
              />
            </div>

            <Input
              label="Storage file key"
              placeholder="papers/2026-cs101-v1.pdf"
              value={fileKeyInput}
              onChange={(e) => setFileKeyInput(e.target.value)}
              helperText="Auto-filled from selected file or specify storage key."
            />

            <Input
              label="SHA-256 Checksum"
              placeholder="Auto-computed on file selection"
              value={checksumInput}
              onChange={(e) => setChecksumInput(e.target.value)}
            />

            {fileError && (
              <p role="alert" className="text-[12px] text-status-rejected">
                {fileError}
              </p>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSubmitOpen(false)}
                disabled={submittingPaper}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={submittingPaper}
                loadingText="Submitting..."
              >
                {targetPaperForVersion ? 'Upload version' : 'Submit paper'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review Modal (HoD / Internal Examiner) */}
      <Dialog
        open={Boolean(reviewPaper)}
        onOpenChange={(open) => {
          if (!open) setReviewPaper(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review question paper</DialogTitle>
            <DialogDescription>
              Record HoD or Internal Examiner moderation decision for{' '}
              {reviewPaper?.courseOffering?.course?.code ?? 'this paper'}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-4">
            <SelectField
              label="Review decision"
              required
              value={reviewDecision}
              onValueChange={(v) =>
                setReviewDecision(v as 'approved' | 'changes_requested')
              }
              options={[
                { value: 'approved', label: 'Approved for HoE sign-off' },
                { value: 'changes_requested', label: 'Changes requested' },
              ]}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="review-comment"
                className="block text-[13px] font-medium text-ink-primary"
              >
                Review comments
              </label>
              <textarea
                id="review-comment"
                rows={4}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Enter moderation feedback or required corrections..."
                className="w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[14px] text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setReviewPaper(null)}
                disabled={submittingReview}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={submittingReview}
                loadingText="Saving review..."
              >
                Submit review
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* HoE Approve Modal */}
      <Dialog
        open={Boolean(approvePaper)}
        onOpenChange={(open) => {
          if (!open) setApprovePaper(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>HoE final approval</DialogTitle>
            <DialogDescription>
              Approve {approvePaper?.courseOffering?.course?.code ?? 'this question paper'}{' '}
              for examination printing.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleApprovePaper(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="approve-comment"
                className="block text-[13px] font-medium text-ink-primary"
              >
                Approval note (optional)
              </label>
              <textarea
                id="approve-comment"
                rows={3}
                value={approveComment}
                onChange={(e) => setApproveComment(e.target.value)}
                placeholder="Optional Head of Examinations approval note..."
                className="w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[14px] text-ink-primary placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setApprovePaper(null)}
                disabled={submittingApprove}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={submittingApprove}
                loadingText="Approving..."
              >
                Approve paper
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Print Authorise Modal */}
      <Dialog
        open={Boolean(printPaper)}
        onOpenChange={(open) => {
          if (!open) setPrintPaper(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Authorise printing</DialogTitle>
            <DialogDescription>
              Specify the exact number of question paper copies to authorise for{' '}
              {printPaper?.courseOffering?.course?.code ?? 'this examination'}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handlePrintAuthorise(e)} className="space-y-4">
            <Input
              label="Copy quantity"
              type="number"
              min={1}
              required
              value={printQuantity}
              onChange={(e) => setPrintQuantity(e.target.value)}
              helperText="Printed quantity is logged in the audit trail."
            />
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setPrintPaper(null)}
                disabled={submittingPrint}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={submittingPrint}
                loadingText="Authorising..."
              >
                Authorise print
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Paper Details Modal */}
      <Dialog
        open={Boolean(detailPaper)}
        onOpenChange={(open) => {
          if (!open) setDetailPaper(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {detailPaper?.courseOffering?.course
                ? `${detailPaper.courseOffering.course.code} — ${detailPaper.courseOffering.course.title}`
                : 'Question paper details'}
            </DialogTitle>
            <DialogDescription>
              Version history, moderation reviews, HoE approvals, and print authorisations.
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="py-8 text-center text-[13px] text-ink-secondary">
              Loading paper history...
            </div>
          ) : detailPaper ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-surface p-3">
                <div>
                  <p className="text-[12px] text-ink-secondary">Current status</p>
                  <div className="mt-1">
                    <StatusBadge status={detailPaper.status} />
                  </div>
                </div>
                <div>
                  <p className="text-[12px] text-ink-secondary">Exam schedule</p>
                  <p className="text-[13px] font-medium text-ink-primary">
                    {detailPaper.examSchedule?.startsAt
                      ? formatDateTime(detailPaper.examSchedule.startsAt)
                      : '—'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-[14px] font-semibold text-ink-primary">Versions</h3>
                {(detailPaper.versions ?? []).length === 0 ? (
                  <p className="text-[13px] text-ink-secondary">No versions uploaded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(detailPaper.versions ?? []).map((v) => (
                      <div
                        key={v.id}
                        className="rounded-control border border-border p-3 text-[13px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink-primary">
                            Version {v.versionNo}
                          </span>
                          <span className="text-[12px] text-ink-secondary">
                            {formatDateTime(v.submittedAt)}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[12px] text-ink-secondary">
                          {v.fileKey}
                        </p>
                        {v.submitter && (
                          <p className="mt-1 text-[12px] text-ink-secondary">
                            Submitted by {v.submitter.fullName}
                          </p>
                        )}
                        {(v.reviews ?? []).length > 0 && (
                          <div className="mt-2 space-y-1 border-t border-border pt-2">
                            {v.reviews?.map((rev) => (
                              <div key={rev.id} className="text-[12px] text-ink-secondary">
                                <span className="font-medium text-ink-primary">
                                  Review ({rev.decision}):
                                </span>{' '}
                                {rev.comment || 'No comment'}{' '}
                                {rev.reviewer ? `— ${rev.reviewer.fullName}` : ''}
                              </div>
                            ))}
                          </div>
                        )}
                        {(v.approvals ?? []).length > 0 && (
                          <div className="mt-2 space-y-1 border-t border-border pt-2">
                            {v.approvals?.map((app) => (
                              <div key={app.id} className="text-[12px] text-status-approved">
                                <span className="font-medium">HoE Approval:</span>{' '}
                                {app.comment || 'Approved'}{' '}
                                {app.approver ? `— ${app.approver.fullName}` : ''}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(detailPaper.printAuthorisations ?? []).length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[14px] font-semibold text-ink-primary">
                    Print authorisations
                  </h3>
                  <div className="space-y-1.5">
                    {detailPaper.printAuthorisations?.map((pa) => (
                      <div
                        key={pa.id}
                        className="flex items-center justify-between rounded-control border border-border p-2.5 text-[13px]"
                      >
                        <span>
                          {formatCount(pa.quantity)} copies authorised
                          {pa.authoriser ? ` by ${pa.authoriser.fullName}` : ''}
                        </span>
                        <span className="text-[12px] text-ink-secondary">
                          {formatDateTime(pa.authorisedAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailPaper(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
