'use client';

import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2, UserPlus } from 'lucide-react';
import {
  PERMISSIONS,
  createCourseOfferingSchema,
  createCourseSchema,
  createEnrolmentSchema,
  type CreateCourseInput,
  type CreateCourseOfferingInput,
  type CreateEnrolmentInput,
} from '@nsbm/shared';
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
import { pluralize } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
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

interface CourseRecord {
  id: string;
  courseCode: string;
  title: string;
  credits: number;
  departmentId: string;
  departmentName?: string;
}

interface CourseOfferingRecord {
  id: string;
  courseId: string;
  courseCode?: string;
  courseTitle?: string;
  semesterId: string;
  semesterLabel?: string;
  lecturerId: string;
  lecturerName?: string;
  enrolmentCount?: number;
}

interface DepartmentOption {
  id: string;
  code: string;
  name: string;
}

interface SemesterOption {
  id: string;
  semesterNumber: number;
  yearLabel?: string;
}

interface LecturerOption {
  id: string;
  fullName?: string;
  staffNo?: string;
}

interface StudentOption {
  id: string;
  registrationNo: string;
  fullName?: string;
}

function normalize<T>(res: PaginatedResponse<T> | T[]): { items: T[]; total: number } {
  if (Array.isArray(res)) return { items: res, total: res.length };
  return { items: res.items ?? [], total: res.total ?? res.items?.length ?? 0 };
}

export default function CoursesPage() {
  const { hasAnyPermission } = useAuth();
  const toast = useToast();
  const canManage = hasAnyPermission([
    PERMISSIONS.COURSE_MANAGE,
    PERMISSIONS.COURSES_MANAGE,
    PERMISSIONS.COURSES_WRITE,
  ]);

  const [tab, setTab] = React.useState<'courses' | 'offerings'>('courses');
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [courses, setCourses] = React.useState<CourseRecord[]>([]);
  const [offerings, setOfferings] = React.useState<CourseOfferingRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Reference options
  const [departments, setDepartments] = React.useState<DepartmentOption[]>([]);
  const [semesters, setSemesters] = React.useState<SemesterOption[]>([]);
  const [lecturers, setLecturers] = React.useState<LecturerOption[]>([]);
  const [students, setStudents] = React.useState<StudentOption[]>([]);
  const [allCourses, setAllCourses] = React.useState<CourseRecord[]>([]);

  // Modals
  const [courseModalOpen, setCourseModalOpen] = React.useState(false);
  const [editingCourse, setEditingCourse] = React.useState<CourseRecord | null>(null);
  const [deletingCourse, setDeletingCourse] = React.useState<CourseRecord | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const [offeringModalOpen, setOfferingModalOpen] = React.useState(false);
  const [enrolOffering, setEnrolOffering] = React.useState<CourseOfferingRecord | null>(null);

  React.useEffect(() => {
    Promise.allSettled([
      apiGet<PaginatedResponse<DepartmentOption> | DepartmentOption[]>('/api/v1/departments?page=1&pageSize=100'),
      apiGet<PaginatedResponse<SemesterOption> | SemesterOption[]>('/api/v1/semesters?page=1&pageSize=100'),
      apiGet<PaginatedResponse<LecturerOption> | LecturerOption[]>('/api/v1/lecturers?page=1&pageSize=100'),
      apiGet<PaginatedResponse<StudentOption> | StudentOption[]>('/api/v1/students?page=1&pageSize=100'),
      apiGet<PaginatedResponse<CourseRecord> | CourseRecord[]>('/api/v1/courses?page=1&pageSize=100'),
    ]).then(([deptRes, semRes, lecRes, stuRes, crsRes]) => {
      if (deptRes.status === 'fulfilled') setDepartments(normalize(deptRes.value).items);
      if (semRes.status === 'fulfilled') setSemesters(normalize(semRes.value).items);
      if (lecRes.status === 'fulfilled') setLecturers(normalize(lecRes.value).items);
      if (stuRes.status === 'fulfilled') setStudents(normalize(stuRes.value).items);
      if (crsRes.status === 'fulfilled') setAllCourses(normalize(crsRes.value).items);
    });
  }, []);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        search: search.trim() || undefined,
      });
      if (tab === 'courses') {
        const res = await apiGet<PaginatedResponse<CourseRecord> | CourseRecord[]>(
          `/api/v1/courses${qs}`,
        );
        const norm = normalize(res);
        setCourses(norm.items);
        setTotal(norm.total);
      } else {
        const res = await apiGet<PaginatedResponse<CourseOfferingRecord> | CourseOfferingRecord[]>(
          `/api/v1/course-offerings${qs}`,
        );
        const norm = normalize(res);
        setOfferings(norm.items);
        setTotal(norm.total);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load courses.');
    } finally {
      setIsLoading(false);
    }
  }, [tab, page, search]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const courseForm = useForm<CreateCourseInput>({
    resolver: zodResolver(createCourseSchema),
    defaultValues: { courseCode: '', title: '', credits: 3, departmentId: '' },
  });

  const offeringForm = useForm<CreateCourseOfferingInput>({
    resolver: zodResolver(createCourseOfferingSchema),
    defaultValues: { courseId: '', semesterId: '', lecturerId: '' },
  });

  const enrolForm = useForm<CreateEnrolmentInput>({
    resolver: zodResolver(createEnrolmentSchema),
    defaultValues: { studentId: '', status: 'enrolled' },
  });

  const openCreateCourse = () => {
    setEditingCourse(null);
    courseForm.reset({
      courseCode: '',
      title: '',
      credits: 3,
      departmentId: departments[0]?.id ?? '',
    });
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: CourseRecord) => {
    setEditingCourse(c);
    courseForm.reset({
      courseCode: c.courseCode,
      title: c.title,
      credits: c.credits,
      departmentId: c.departmentId,
    });
    setCourseModalOpen(true);
  };

  const submitCourse = async (values: CreateCourseInput) => {
    try {
      if (editingCourse) {
        await apiPatch(`/api/v1/courses/${editingCourse.id}`, values);
        toast.success('Course updated');
      } else {
        await apiPost('/api/v1/courses', values);
        toast.success('Course created');
      }
      setCourseModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const handleDeleteCourse = async () => {
    if (!deletingCourse) return;
    setIsDeleting(true);
    try {
      await apiDelete(`/api/v1/courses/${deletingCourse.id}`);
      toast.success('Course deleted');
      setDeletingCourse(null);
      await loadData();
    } catch (err) {
      toast.error('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const openCreateOffering = () => {
    offeringForm.reset({
      courseId: allCourses[0]?.id ?? '',
      semesterId: semesters[0]?.id ?? '',
      lecturerId: lecturers[0]?.id ?? '',
    });
    setOfferingModalOpen(true);
  };

  const submitOffering = async (values: CreateCourseOfferingInput) => {
    try {
      await apiPost('/api/v1/course-offerings', values);
      toast.success('Course offering created');
      setOfferingModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const openEnrolModal = (offering: CourseOfferingRecord) => {
    setEnrolOffering(offering);
    enrolForm.reset({ studentId: students[0]?.id ?? '', status: 'enrolled' });
  };

  const submitEnrolment = async (values: CreateEnrolmentInput) => {
    if (!enrolOffering) return;
    try {
      await apiPost(`/api/v1/course-offerings/${enrolOffering.id}/enrolments`, values);
      toast.success('Student enrolled');
      setEnrolOffering(null);
      await loadData();
    } catch (err) {
      toast.error('Enrolment failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const courseColumns: ColumnDef<CourseRecord>[] = [
    {
      accessorKey: 'courseCode',
      header: 'Course code',
      cell: ({ row }) => (
        <span className="tabular-nums font-semibold text-ink-primary">
          {row.original.courseCode}
        </span>
      ),
    },
    { accessorKey: 'title', header: 'Course title' },
    {
      accessorKey: 'credits',
      header: 'Credits',
      cell: ({ row }) => (
        <span className="tabular-nums">{pluralize(row.original.credits, 'credit')}</span>
      ),
    },
    {
      id: 'department',
      header: 'Department',
      cell: ({ row }) =>
        row.original.departmentName ??
        departments.find((d) => d.id === row.original.departmentId)?.name ??
        '—',
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) =>
        canManage ? (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" onClick={() => openEditCourse(row.original)}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeletingCourse(row.original)}
              className="text-status-rejected hover:bg-status-rejected-bg hover:text-status-rejected"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </Button>
          </div>
        ) : null,
    },
  ];

  const offeringColumns: ColumnDef<CourseOfferingRecord>[] = [
    {
      id: 'course',
      header: 'Course',
      cell: ({ row }) => {
        const c = allCourses.find((x) => x.id === row.original.courseId);
        return (
          <div>
            <p className="font-semibold text-ink-primary">
              {row.original.courseCode ?? c?.courseCode ?? '—'}
            </p>
            <p className="text-[12px] text-ink-secondary">
              {row.original.courseTitle ?? c?.title ?? ''}
            </p>
          </div>
        );
      },
    },
    {
      id: 'semester',
      header: 'Semester',
      cell: ({ row }) => {
        const s = semesters.find((x) => x.id === row.original.semesterId);
        return (
          row.original.semesterLabel ??
          (s ? `${s.yearLabel ? `${s.yearLabel} ` : ''}Semester ${s.semesterNumber}` : '—')
        );
      },
    },
    {
      id: 'lecturer',
      header: 'Lecturer',
      cell: ({ row }) => {
        const l = lecturers.find((x) => x.id === row.original.lecturerId);
        return row.original.lecturerName ?? l?.fullName ?? '—';
      },
    },
    {
      id: 'enrolments',
      header: 'Enrolled',
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.enrolmentCount !== undefined
            ? pluralize(row.original.enrolmentCount, 'student')
            : '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) =>
        canManage ? (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => openEnrolModal(row.original)}>
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enrol student</span>
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Courses & offerings"
        description="Manage the course catalogue, semester offerings, and student enrolments."
        action={
          canManage ? (
            <Button onClick={tab === 'courses' ? openCreateCourse : openCreateOffering}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{tab === 'courses' ? 'Create course' : 'Create offering'}</span>
            </Button>
          ) : undefined
        }
      />

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as 'courses' | 'offerings');
          setPage(1);
        }}
      >
        <TabsList>
          <TabsTrigger value="courses">Courses</TabsTrigger>
          <TabsTrigger value="offerings">Course offerings</TabsTrigger>
        </TabsList>

        <Card className="my-4 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={tab === 'courses' ? 'Search courses' : 'Search offerings'}
              type="search"
              placeholder="Course code or title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </Card>

        <TabsContent value="courses" className="mt-0">
          <DataTable
            columns={courseColumns}
            data={courses}
            total={total}
            page={page}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadData()}
            getRowId={(r) => r.id}
            emptyTitle="No courses found"
            emptyDescription="Create a course module to add it to the university catalogue."
          />
        </TabsContent>

        <TabsContent value="offerings" className="mt-0">
          <DataTable
            columns={offeringColumns}
            data={offerings}
            total={total}
            page={page}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadData()}
            getRowId={(r) => r.id}
            emptyTitle="No course offerings found"
            emptyDescription="Create a course offering to assign a lecturer for a semester."
          />
        </TabsContent>
      </Tabs>

      {/* Course Create/Edit Dialog */}
      <Dialog open={courseModalOpen} onOpenChange={setCourseModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCourse ? 'Edit course' : 'Create course'}</DialogTitle>
            <DialogDescription>
              Course codes are automatically formatted in uppercase.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={courseForm.handleSubmit(submitCourse)} className="space-y-4">
            <Input
              label="Course code"
              placeholder="CS3010"
              required
              error={courseForm.formState.errors.courseCode?.message}
              {...courseForm.register('courseCode')}
            />
            <Input
              label="Course title"
              placeholder="Software Architecture"
              required
              error={courseForm.formState.errors.title?.message}
              {...courseForm.register('title')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Credits"
                type="number"
                min={1}
                max={30}
                required
                error={courseForm.formState.errors.credits?.message}
                {...courseForm.register('credits', { valueAsNumber: true })}
              />
              <SelectField
                label="Department"
                required
                value={courseForm.watch('departmentId')}
                onValueChange={(v) => courseForm.setValue('departmentId', v, { shouldValidate: true })}
                options={departments.map((d) => ({ value: d.id, label: `${d.code} — ${d.name}` }))}
                error={courseForm.formState.errors.departmentId?.message}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCourseModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={courseForm.formState.isSubmitting}>
                {editingCourse ? 'Save changes' : 'Create course'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Offering Create Dialog */}
      <Dialog open={offeringModalOpen} onOpenChange={setOfferingModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create course offering</DialogTitle>
            <DialogDescription>
              Link a course to a semester and assign a responsible lecturer.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={offeringForm.handleSubmit(submitOffering)} className="space-y-4">
            <SelectField
              label="Course"
              required
              value={offeringForm.watch('courseId')}
              onValueChange={(v) => offeringForm.setValue('courseId', v, { shouldValidate: true })}
              options={allCourses.map((c) => ({ value: c.id, label: `${c.courseCode} — ${c.title}` }))}
              error={offeringForm.formState.errors.courseId?.message}
            />
            <SelectField
              label="Semester"
              required
              value={offeringForm.watch('semesterId')}
              onValueChange={(v) => offeringForm.setValue('semesterId', v, { shouldValidate: true })}
              options={semesters.map((s) => ({
                value: s.id,
                label: `${s.yearLabel ? `${s.yearLabel} ` : ''}Semester ${s.semesterNumber}`,
              }))}
              error={offeringForm.formState.errors.semesterId?.message}
            />
            <SelectField
              label="Lecturer"
              required
              value={offeringForm.watch('lecturerId')}
              onValueChange={(v) => offeringForm.setValue('lecturerId', v, { shouldValidate: true })}
              options={lecturers.map((l) => ({
                value: l.id,
                label: l.fullName ? `${l.fullName}${l.staffNo ? ` (${l.staffNo})` : ''}` : l.id,
              }))}
              error={offeringForm.formState.errors.lecturerId?.message}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setOfferingModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={offeringForm.formState.isSubmitting}>
                Create offering
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Enrol Student Dialog */}
      <Dialog open={Boolean(enrolOffering)} onOpenChange={(open) => !open && setEnrolOffering(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enrol student</DialogTitle>
            <DialogDescription>
              Select a student to enrol in {enrolOffering?.courseCode ?? 'this offering'}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={enrolForm.handleSubmit(submitEnrolment)} className="space-y-4">
            <SelectField
              label="Student"
              required
              value={enrolForm.watch('studentId')}
              onValueChange={(v) => enrolForm.setValue('studentId', v, { shouldValidate: true })}
              options={students.map((s) => ({
                value: s.id,
                label: `${s.registrationNo}${s.fullName ? ` — ${s.fullName}` : ''}`,
              }))}
              error={enrolForm.formState.errors.studentId?.message}
            />
            <SelectField
              label="Enrolment status"
              required
              value={enrolForm.watch('status')}
              onValueChange={(v) =>
                enrolForm.setValue('status', v as CreateEnrolmentInput['status'])
              }
              options={[
                { value: 'enrolled', label: 'Enrolled' },
                { value: 'dropped', label: 'Dropped' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setEnrolOffering(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={enrolForm.formState.isSubmitting}>
                Enrol student
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingCourse)}
        onOpenChange={(open) => !open && setDeletingCourse(null)}
        title="Delete course"
        description={`Delete ${deletingCourse?.courseCode ?? 'this course'}? Soft-deleted courses remain in historical records.`}
        confirmLabel="Delete course"
        isLoading={isDeleting}
        onConfirm={handleDeleteCourse}
      />
    </div>
  );
}
