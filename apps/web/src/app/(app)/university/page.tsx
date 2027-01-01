'use client';

import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  PERMISSIONS,
  createAcademicYearSchema,
  createDepartmentSchema,
  createFacultySchema,
  createProgrammeSchema,
  createSemesterSchema,
  type CreateAcademicYearInput,
  type CreateDepartmentInput,
  type CreateFacultyInput,
  type CreateProgrammeInput,
  type CreateSemesterInput,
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
import { formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/Button';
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

interface Faculty {
  id: string;
  name: string;
  code: string;
  createdAt?: string;
}

interface Department {
  id: string;
  facultyId: string;
  facultyName?: string;
  name: string;
  code: string;
}

interface Programme {
  id: string;
  departmentId: string;
  departmentName?: string;
  name: string;
  code: string;
  degreeType: string;
}

interface AcademicYear {
  id: string;
  yearLabel: string;
  startDate: string;
  endDate: string;
}

interface Semester {
  id: string;
  academicYearId: string;
  yearLabel?: string;
  semesterNumber: number;
  startDate: string;
  endDate: string;
}

type EntityTab = 'faculties' | 'departments' | 'programmes' | 'academic-years' | 'semesters';

function normalizePaginated<T>(res: PaginatedResponse<T> | T[]): { items: T[]; total: number } {
  if (Array.isArray(res)) return { items: res, total: res.length };
  return { items: res.items ?? [], total: res.total ?? res.items?.length ?? 0 };
}

export default function UniversityPage() {
  const { hasAnyPermission } = useAuth();
  const toast = useToast();
  const canManage = hasAnyPermission([PERMISSIONS.UNIVERSITY_MANAGE, PERMISSIONS.UNIVERSITY_WRITE]);

  const [activeTab, setActiveTab] = React.useState<EntityTab>('faculties');

  // Reference lists for dropdowns
  const [allFaculties, setAllFaculties] = React.useState<Faculty[]>([]);
  const [allDepartments, setAllDepartments] = React.useState<Department[]>([]);
  const [allYears, setAllYears] = React.useState<AcademicYear[]>([]);

  // Active tab paginated data
  const [page, setPage] = React.useState(1);
  const [rows, setRows] = React.useState<unknown[]>([]);
  const [total, setTotal] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Dialog states
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingFaculty, setEditingFaculty] = React.useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = React.useState<Faculty | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const loadReferenceLists = React.useCallback(async () => {
    const [facRes, deptRes, yearRes] = await Promise.allSettled([
      apiGet<PaginatedResponse<Faculty> | Faculty[]>('/api/v1/faculties?page=1&pageSize=100'),
      apiGet<PaginatedResponse<Department> | Department[]>('/api/v1/departments?page=1&pageSize=100'),
      apiGet<PaginatedResponse<AcademicYear> | AcademicYear[]>('/api/v1/academic-years?page=1&pageSize=100'),
    ]);
    if (facRes.status === 'fulfilled') setAllFaculties(normalizePaginated(facRes.value).items);
    if (deptRes.status === 'fulfilled') setAllDepartments(normalizePaginated(deptRes.value).items);
    if (yearRes.status === 'fulfilled') setAllYears(normalizePaginated(yearRes.value).items);
  }, []);

  const loadTab = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ page, pageSize: 25 });
      const res = await apiGet<PaginatedResponse<unknown> | unknown[]>(`/api/v1/${activeTab}${qs}`);
      const normalized = normalizePaginated(res);
      setRows(normalized.items);
      setTotal(normalized.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load records.');
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, page]);

  React.useEffect(() => {
    void loadReferenceLists();
  }, [loadReferenceLists]);

  React.useEffect(() => {
    void loadTab();
  }, [loadTab]);

  const handleTabChange = (next: string) => {
    setActiveTab(next as EntityTab);
    setPage(1);
  };

  // Forms
  const facultyForm = useForm<CreateFacultyInput>({
    resolver: zodResolver(createFacultySchema),
    defaultValues: { name: '', code: '' },
  });
  const departmentForm = useForm<CreateDepartmentInput>({
    resolver: zodResolver(createDepartmentSchema),
    defaultValues: { facultyId: '', name: '', code: '' },
  });
  const programmeForm = useForm<CreateProgrammeInput>({
    resolver: zodResolver(createProgrammeSchema),
    defaultValues: { departmentId: '', name: '', code: '', degreeType: '' },
  });
  const yearForm = useForm<CreateAcademicYearInput>({
    resolver: zodResolver(createAcademicYearSchema),
    defaultValues: { yearLabel: '', startDate: '', endDate: '' },
  });
  const semesterForm = useForm<CreateSemesterInput>({
    resolver: zodResolver(createSemesterSchema),
    defaultValues: { academicYearId: '', semesterNumber: 1, startDate: '', endDate: '' },
  });

  const openCreateModal = () => {
    setEditingFaculty(null);
    facultyForm.reset({ name: '', code: '' });
    departmentForm.reset({ facultyId: allFaculties[0]?.id ?? '', name: '', code: '' });
    programmeForm.reset({
      departmentId: allDepartments[0]?.id ?? '',
      name: '',
      code: '',
      degreeType: 'BSc (Hons)',
    });
    yearForm.reset({ yearLabel: '', startDate: '', endDate: '' });
    semesterForm.reset({
      academicYearId: allYears[0]?.id ?? '',
      semesterNumber: 1,
      startDate: '',
      endDate: '',
    });
    setModalOpen(true);
  };

  const openEditFaculty = (faculty: Faculty) => {
    setEditingFaculty(faculty);
    facultyForm.reset({ name: faculty.name, code: faculty.code });
    setModalOpen(true);
  };

  const submitFaculty = async (values: CreateFacultyInput) => {
    try {
      if (editingFaculty) {
        await apiPatch(`/api/v1/faculties/${editingFaculty.id}`, values);
        toast.success('Faculty updated');
      } else {
        await apiPost('/api/v1/faculties', values);
        toast.success('Faculty created');
      }
      setModalOpen(false);
      await Promise.all([loadTab(), loadReferenceLists()]);
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const submitDepartment = async (values: CreateDepartmentInput) => {
    try {
      await apiPost('/api/v1/departments', values);
      toast.success('Department created');
      setModalOpen(false);
      await Promise.all([loadTab(), loadReferenceLists()]);
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const submitProgramme = async (values: CreateProgrammeInput) => {
    try {
      await apiPost('/api/v1/programmes', values);
      toast.success('Programme created');
      setModalOpen(false);
      await loadTab();
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const submitYear = async (values: CreateAcademicYearInput) => {
    try {
      await apiPost('/api/v1/academic-years', values);
      toast.success('Academic year created');
      setModalOpen(false);
      await Promise.all([loadTab(), loadReferenceLists()]);
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const submitSemester = async (values: CreateSemesterInput) => {
    try {
      await apiPost('/api/v1/semesters', values);
      toast.success('Semester created');
      setModalOpen(false);
      await loadTab();
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const handleDeleteFaculty = async () => {
    if (!deletingFaculty) return;
    setIsDeleting(true);
    try {
      await apiDelete(`/api/v1/faculties/${deletingFaculty.id}`);
      toast.success('Faculty removed');
      setDeletingFaculty(null);
      await Promise.all([loadTab(), loadReferenceLists()]);
    } catch (err) {
      toast.error('Delete failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const facultyColumns: ColumnDef<Faculty>[] = [
    { accessorKey: 'code', header: 'Code', cell: ({ row }) => <span className="font-semibold text-ink-primary">{row.original.code}</span> },
    { accessorKey: 'name', header: 'Faculty name' },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) =>
        canManage ? (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openEditFaculty(row.original)}
              aria-label={`Edit ${row.original.name}`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeletingFaculty(row.original)}
              aria-label={`Delete ${row.original.name}`}
              className="text-status-rejected hover:bg-status-rejected-bg hover:text-status-rejected"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </Button>
          </div>
        ) : null,
    },
  ];

  const departmentColumns: ColumnDef<Department>[] = [
    { accessorKey: 'code', header: 'Code', cell: ({ row }) => <span className="font-semibold">{row.original.code}</span> },
    { accessorKey: 'name', header: 'Department name' },
    {
      id: 'faculty',
      header: 'Faculty',
      cell: ({ row }) =>
        row.original.facultyName ??
        allFaculties.find((f) => f.id === row.original.facultyId)?.name ??
        '—',
    },
  ];

  const programmeColumns: ColumnDef<Programme>[] = [
    { accessorKey: 'code', header: 'Code', cell: ({ row }) => <span className="font-semibold">{row.original.code}</span> },
    { accessorKey: 'name', header: 'Programme name' },
    { accessorKey: 'degreeType', header: 'Degree type' },
    {
      id: 'department',
      header: 'Department',
      cell: ({ row }) =>
        row.original.departmentName ??
        allDepartments.find((d) => d.id === row.original.departmentId)?.name ??
        '—',
    },
  ];

  const yearColumns: ColumnDef<AcademicYear>[] = [
    { accessorKey: 'yearLabel', header: 'Academic year', cell: ({ row }) => <span className="tabular-nums font-semibold">{row.original.yearLabel}</span> },
    { accessorKey: 'startDate', header: 'Start date', cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.startDate)}</span> },
    { accessorKey: 'endDate', header: 'End date', cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.endDate)}</span> },
  ];

  const semesterColumns: ColumnDef<Semester>[] = [
    {
      id: 'year',
      header: 'Academic year',
      cell: ({ row }) =>
        row.original.yearLabel ??
        allYears.find((y) => y.id === row.original.academicYearId)?.yearLabel ??
        '—',
    },
    { accessorKey: 'semesterNumber', header: 'Semester', cell: ({ row }) => <span className="tabular-nums font-semibold">Semester {row.original.semesterNumber}</span> },
    { accessorKey: 'startDate', header: 'Start date', cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.startDate)}</span> },
    { accessorKey: 'endDate', header: 'End date', cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.endDate)}</span> },
  ];

  const createLabelMap: Record<EntityTab, string> = {
    faculties: 'Create faculty',
    departments: 'Create department',
    programmes: 'Create programme',
    'academic-years': 'Create academic year',
    semesters: 'Create semester',
  };

  return (
    <div>
      <PageHeader
        title="University structure"
        description="Manage faculties, departments, degree programmes, academic years, and semesters."
        action={
          canManage ? (
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{createLabelMap[activeTab]}</span>
            </Button>
          ) : undefined
        }
      />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="faculties">Faculties</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="programmes">Programmes</TabsTrigger>
          <TabsTrigger value="academic-years">Academic years</TabsTrigger>
          <TabsTrigger value="semesters">Semesters</TabsTrigger>
        </TabsList>

        <TabsContent value="faculties">
          <DataTable
            columns={facultyColumns as ColumnDef<unknown>[]}
            data={rows}
            total={total}
            page={page}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadTab()}
            emptyTitle="No faculties found"
            emptyDescription="Create the first faculty to begin structuring departments and programmes."
          />
        </TabsContent>

        <TabsContent value="departments">
          <DataTable
            columns={departmentColumns as ColumnDef<unknown>[]}
            data={rows}
            total={total}
            page={page}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadTab()}
            emptyTitle="No departments found"
            emptyDescription="Create a department under an existing faculty."
          />
        </TabsContent>

        <TabsContent value="programmes">
          <DataTable
            columns={programmeColumns as ColumnDef<unknown>[]}
            data={rows}
            total={total}
            page={page}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadTab()}
            emptyTitle="No programmes found"
            emptyDescription="Create a degree programme linked to a department."
          />
        </TabsContent>

        <TabsContent value="academic-years">
          <DataTable
            columns={yearColumns as ColumnDef<unknown>[]}
            data={rows}
            total={total}
            page={page}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadTab()}
            emptyTitle="No academic years found"
            emptyDescription="Create an academic year with start and end dates."
          />
        </TabsContent>

        <TabsContent value="semesters">
          <DataTable
            columns={semesterColumns as ColumnDef<unknown>[]}
            data={rows}
            total={total}
            page={page}
            onPageChange={setPage}
            isLoading={isLoading}
            error={error}
            onRetry={() => void loadTab()}
            emptyTitle="No semesters found"
            emptyDescription="Create a semester linked to an academic year."
          />
        </TabsContent>
      </Tabs>

      {/* Create / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingFaculty ? 'Edit faculty' : createLabelMap[activeTab]}
            </DialogTitle>
            <DialogDescription>
              Enter the details below and save your changes.
            </DialogDescription>
          </DialogHeader>

          {activeTab === 'faculties' && (
            <form onSubmit={facultyForm.handleSubmit(submitFaculty)} className="space-y-4">
              <Input
                label="Faculty code"
                placeholder="FOC"
                required
                error={facultyForm.formState.errors.code?.message}
                {...facultyForm.register('code')}
              />
              <Input
                label="Faculty name"
                placeholder="Faculty of Computing"
                required
                error={facultyForm.formState.errors.name?.message}
                {...facultyForm.register('name')}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={facultyForm.formState.isSubmitting}>
                  {editingFaculty ? 'Save changes' : 'Create faculty'}
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeTab === 'departments' && (
            <form onSubmit={departmentForm.handleSubmit(submitDepartment)} className="space-y-4">
              <SelectField
                label="Faculty"
                required
                value={departmentForm.watch('facultyId')}
                onValueChange={(v) => departmentForm.setValue('facultyId', v, { shouldValidate: true })}
                options={allFaculties.map((f) => ({ value: f.id, label: `${f.code} — ${f.name}` }))}
                error={departmentForm.formState.errors.facultyId?.message}
              />
              <Input
                label="Department code"
                placeholder="CS"
                required
                error={departmentForm.formState.errors.code?.message}
                {...departmentForm.register('code')}
              />
              <Input
                label="Department name"
                placeholder="Department of Computer Science"
                required
                error={departmentForm.formState.errors.name?.message}
                {...departmentForm.register('name')}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={departmentForm.formState.isSubmitting}>
                  Create department
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeTab === 'programmes' && (
            <form onSubmit={programmeForm.handleSubmit(submitProgramme)} className="space-y-4">
              <SelectField
                label="Department"
                required
                value={programmeForm.watch('departmentId')}
                onValueChange={(v) => programmeForm.setValue('departmentId', v, { shouldValidate: true })}
                options={allDepartments.map((d) => ({ value: d.id, label: `${d.code} — ${d.name}` }))}
                error={programmeForm.formState.errors.departmentId?.message}
              />
              <Input
                label="Programme code"
                placeholder="SE-BSC"
                required
                error={programmeForm.formState.errors.code?.message}
                {...programmeForm.register('code')}
              />
              <Input
                label="Programme name"
                placeholder="BSc (Hons) in Software Engineering"
                required
                error={programmeForm.formState.errors.name?.message}
                {...programmeForm.register('name')}
              />
              <Input
                label="Degree type"
                placeholder="BSc (Hons)"
                required
                error={programmeForm.formState.errors.degreeType?.message}
                {...programmeForm.register('degreeType')}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={programmeForm.formState.isSubmitting}>
                  Create programme
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeTab === 'academic-years' && (
            <form onSubmit={yearForm.handleSubmit(submitYear)} className="space-y-4">
              <Input
                label="Year label"
                placeholder="2026/2027"
                required
                error={yearForm.formState.errors.yearLabel?.message}
                {...yearForm.register('yearLabel')}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Start date"
                  type="date"
                  required
                  error={yearForm.formState.errors.startDate?.message}
                  {...yearForm.register('startDate')}
                />
                <Input
                  label="End date"
                  type="date"
                  required
                  error={yearForm.formState.errors.endDate?.message}
                  {...yearForm.register('endDate')}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={yearForm.formState.isSubmitting}>
                  Create academic year
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeTab === 'semesters' && (
            <form onSubmit={semesterForm.handleSubmit(submitSemester)} className="space-y-4">
              <SelectField
                label="Academic year"
                required
                value={semesterForm.watch('academicYearId')}
                onValueChange={(v) => semesterForm.setValue('academicYearId', v, { shouldValidate: true })}
                options={allYears.map((y) => ({ value: y.id, label: y.yearLabel }))}
                error={semesterForm.formState.errors.academicYearId?.message}
              />
              <Input
                label="Semester number"
                type="number"
                min={1}
                max={4}
                required
                error={semesterForm.formState.errors.semesterNumber?.message}
                {...semesterForm.register('semesterNumber', { valueAsNumber: true })}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Start date"
                  type="date"
                  required
                  error={semesterForm.formState.errors.startDate?.message}
                  {...semesterForm.register('startDate')}
                />
                <Input
                  label="End date"
                  type="date"
                  required
                  error={semesterForm.formState.errors.endDate?.message}
                  {...semesterForm.register('endDate')}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={semesterForm.formState.isSubmitting}>
                  Create semester
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingFaculty)}
        onOpenChange={(open) => !open && setDeletingFaculty(null)}
        title="Delete faculty"
        description={`Remove ${deletingFaculty?.name ?? 'this faculty'}? Existing departments linked to it may prevent deletion.`}
        confirmLabel="Delete faculty"
        isLoading={isDeleting}
        onConfirm={handleDeleteFaculty}
      />
    </div>
  );
}
