'use client';

import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus } from 'lucide-react';
import {
  PERMISSIONS,
  createLecturerSchema,
  type CreateLecturerInput,
} from '@nsbm/shared';
import {
  ApiError,
  apiGet,
  apiPatch,
  apiPost,
  buildQuery,
  type PaginatedResponse,
} from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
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

interface LecturerRecord {
  id: string;
  staffNo?: string;
  title?: string;
  fullName?: string;
  email?: string;
  departmentId: string;
  departmentName?: string;
}

interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

export default function LecturersPage() {
  const { hasAnyPermission } = useAuth();
  const toast = useToast();
  const canWrite = hasAnyPermission([PERMISSIONS.STUDENT_WRITE, PERMISSIONS.LECTURERS_WRITE]);

  const [lecturers, setLecturers] = React.useState<LecturerRecord[]>([]);
  const [departments, setDepartments] = React.useState<DepartmentOption[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<LecturerRecord | null>(null);

  React.useEffect(() => {
    apiGet<PaginatedResponse<DepartmentOption> | DepartmentOption[]>('/api/v1/departments?page=1&pageSize=100')
      .then((res) => setDepartments(Array.isArray(res) ? res : (res.items ?? [])))
      .catch(() => {});
  }, []);

  const loadLecturers = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        search: search.trim() || undefined,
      });
      const res = await apiGet<PaginatedResponse<LecturerRecord> | LecturerRecord[]>(
        `/api/v1/lecturers${qs}`,
      );
      if (Array.isArray(res)) {
        setLecturers(res);
        setTotal(res.length);
      } else {
        setLecturers(res.items ?? []);
        setTotal(res.total ?? res.items?.length ?? 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load lecturers.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search]);

  React.useEffect(() => {
    void loadLecturers();
  }, [loadLecturers]);

  const form = useForm<CreateLecturerInput>({
    resolver: zodResolver(createLecturerSchema),
    defaultValues: {
      staffNo: '',
      title: 'Senior Lecturer',
      fullName: '',
      email: '',
      departmentId: '',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      staffNo: '',
      title: 'Senior Lecturer',
      fullName: '',
      email: '',
      departmentId: departments[0]?.id ?? '',
    });
    setModalOpen(true);
  };

  const openEdit = (lecturer: LecturerRecord) => {
    setEditing(lecturer);
    form.reset({
      staffNo: lecturer.staffNo ?? '',
      title: lecturer.title ?? '',
      fullName: lecturer.fullName ?? '',
      email: lecturer.email ?? '',
      departmentId: lecturer.departmentId,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: CreateLecturerInput) => {
    try {
      if (editing) {
        await apiPatch(`/api/v1/lecturers/${editing.id}`, values);
        toast.success('Lecturer updated');
      } else {
        await apiPost('/api/v1/lecturers', values);
        toast.success('Lecturer created');
      }
      setModalOpen(false);
      await loadLecturers();
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const columns: ColumnDef<LecturerRecord>[] = [
    {
      accessorKey: 'staffNo',
      header: 'Staff no.',
      cell: ({ row }) => (
        <span className="tabular-nums font-semibold text-ink-primary">
          {row.original.staffNo || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'fullName',
      header: 'Lecturer',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink-primary">
            {row.original.title ? `${row.original.title} ` : ''}
            {row.original.fullName || '—'}
          </p>
          {row.original.email && (
            <p className="text-[12px] text-ink-secondary">{row.original.email}</p>
          )}
        </div>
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
        canWrite ? (
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => openEdit(row.original)}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Lecturers"
        description="Manage academic staff records and department assignments."
        action={
          canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create lecturer</span>
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Search lecturers"
            type="search"
            placeholder="Staff no., name, or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={lecturers}
        total={total}
        page={page}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={() => void loadLecturers()}
        getRowId={(r) => r.id}
        emptyTitle="No lecturers found"
        emptyDescription="Create a lecturer record to assign course offerings."
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit lecturer' : 'Create lecturer'}</DialogTitle>
            <DialogDescription>
              Enter academic staff details and department assignment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Staff number"
                placeholder="EMP-1042"
                error={form.formState.errors.staffNo?.message}
                {...form.register('staffNo')}
              />
              <Input
                label="Title"
                placeholder="Senior Lecturer"
                error={form.formState.errors.title?.message}
                {...form.register('title')}
              />
            </div>
            <Input
              label="Full name"
              placeholder="Dr. Kasun Silva"
              error={form.formState.errors.fullName?.message}
              {...form.register('fullName')}
            />
            <Input
              label="University email"
              type="email"
              placeholder="kasun.silva@nsbm.ac.lk"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <SelectField
              label="Department"
              required
              value={form.watch('departmentId')}
              onValueChange={(v) => form.setValue('departmentId', v, { shouldValidate: true })}
              options={departments.map((d) => ({ value: d.id, label: `${d.code} — ${d.name}` }))}
              error={form.formState.errors.departmentId?.message}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={form.formState.isSubmitting}>
                {editing ? 'Save changes' : 'Create lecturer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
