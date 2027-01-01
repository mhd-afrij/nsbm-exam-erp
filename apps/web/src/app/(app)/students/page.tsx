'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus } from 'lucide-react';
import {
  PERMISSIONS,
  createStudentSchema,
  type CreateStudentInput,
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
import { StatusBadge } from '@/components/ui/Badge';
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

interface StudentRecord {
  id: string;
  registrationNo: string;
  fullName?: string;
  email?: string;
  programmeId: string;
  programmeName?: string;
  currentYear: number;
  status: 'active' | 'suspended' | 'graduated' | 'withdrawn';
}

interface ProgrammeOption {
  id: string;
  name: string;
  code: string;
}

export default function StudentsPage() {
  const searchParams = useSearchParams();
  const { hasAnyPermission } = useAuth();
  const toast = useToast();
  const canWrite = hasAnyPermission([PERMISSIONS.STUDENT_WRITE, PERMISSIONS.STUDENTS_WRITE]);

  const [students, setStudents] = React.useState<StudentRecord[]>([]);
  const [programmes, setProgrammes] = React.useState<ProgrammeOption[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState(() => searchParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<StudentRecord | null>(null);

  React.useEffect(() => {
    apiGet<PaginatedResponse<ProgrammeOption> | ProgrammeOption[]>('/api/v1/programmes?page=1&pageSize=100')
      .then((res) => setProgrammes(Array.isArray(res) ? res : (res.items ?? [])))
      .catch(() => {});
  }, []);

  const loadStudents = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      const res = await apiGet<PaginatedResponse<StudentRecord> | StudentRecord[]>(
        `/api/v1/students${qs}`,
      );
      if (Array.isArray(res)) {
        setStudents(res);
        setTotal(res.length);
      } else {
        setStudents(res.items ?? []);
        setTotal(res.total ?? res.items?.length ?? 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load students.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  React.useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const form = useForm<CreateStudentInput>({
    resolver: zodResolver(createStudentSchema),
    defaultValues: {
      registrationNo: '',
      fullName: '',
      email: '',
      programmeId: '',
      currentYear: 1,
      status: 'active',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      registrationNo: '',
      fullName: '',
      email: '',
      programmeId: programmes[0]?.id ?? '',
      currentYear: 1,
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (student: StudentRecord) => {
    setEditing(student);
    form.reset({
      registrationNo: student.registrationNo,
      fullName: student.fullName ?? '',
      email: student.email ?? '',
      programmeId: student.programmeId,
      currentYear: student.currentYear,
      status: student.status,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: CreateStudentInput) => {
    try {
      if (editing) {
        await apiPatch(`/api/v1/students/${editing.id}`, values);
        toast.success('Student updated');
      } else {
        await apiPost('/api/v1/students', values);
        toast.success('Student created');
      }
      setModalOpen(false);
      await loadStudents();
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const columns: ColumnDef<StudentRecord>[] = [
    {
      accessorKey: 'registrationNo',
      header: 'Registration no.',
      cell: ({ row }) => (
        <span className="tabular-nums font-semibold text-ink-primary">
          {row.original.registrationNo}
        </span>
      ),
    },
    {
      accessorKey: 'fullName',
      header: 'Student',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink-primary">{row.original.fullName || '—'}</p>
          {row.original.email && (
            <p className="text-[12px] text-ink-secondary">{row.original.email}</p>
          )}
        </div>
      ),
    },
    {
      id: 'programme',
      header: 'Programme',
      cell: ({ row }) =>
        row.original.programmeName ??
        programmes.find((p) => p.id === row.original.programmeId)?.name ??
        '—',
    },
    {
      accessorKey: 'currentYear',
      header: 'Year',
      cell: ({ row }) => <span className="tabular-nums">Year {row.original.currentYear}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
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
        title="Students"
        description="Search and manage student registrations, programmes, and academic year statuses."
        action={
          canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create student</span>
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="Search students"
            type="search"
            placeholder="Registration no., name, or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <SelectField
            label="Status"
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'graduated', label: 'Graduated' },
              { value: 'withdrawn', label: 'Withdrawn' },
            ]}
          />
          <div className="flex items-end">
            {(search || statusFilter !== 'all') && (
              <Button
                variant="ghost"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setPage(1);
                }}
              >
                Clear all
              </Button>
            )}
          </div>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={students}
        total={total}
        page={page}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={() => void loadStudents()}
        getRowId={(r) => r.id}
        emptyTitle="No students found"
        emptyDescription="Create a student record or adjust your search filters."
        renderMobileCard={(row) => (
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="tabular-nums text-[13px] font-semibold text-ink-primary">
                {row.registrationNo}
              </p>
              <p className="text-[14px] font-medium text-ink-primary">{row.fullName || '—'}</p>
              <p className="text-[12px] text-ink-secondary">
                {row.programmeName ?? programmes.find((p) => p.id === row.programmeId)?.name ?? '—'} &middot; Year {row.currentYear}
              </p>
              <div className="pt-1">
                <StatusBadge status={row.status} />
              </div>
            </div>
            {canWrite && (
              <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
                Edit
              </Button>
            )}
          </div>
        )}
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit student' : 'Create student'}</DialogTitle>
            <DialogDescription>
              Enter the student&apos;s registration number, programme, and current year.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Registration number"
              placeholder="NSBM/2026/CS/001"
              required
              error={form.formState.errors.registrationNo?.message}
              {...form.register('registrationNo')}
            />
            <Input
              label="Full name"
              placeholder="Amaya Perera"
              error={form.formState.errors.fullName?.message}
              {...form.register('fullName')}
            />
            <Input
              label="University email"
              type="email"
              placeholder="amaya@students.nsbm.ac.lk"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <SelectField
              label="Programme"
              required
              value={form.watch('programmeId')}
              onValueChange={(v) => form.setValue('programmeId', v, { shouldValidate: true })}
              options={programmes.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
              error={form.formState.errors.programmeId?.message}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Current year"
                type="number"
                min={1}
                max={6}
                required
                error={form.formState.errors.currentYear?.message}
                {...form.register('currentYear', { valueAsNumber: true })}
              />
              <SelectField
                label="Status"
                required
                value={form.watch('status')}
                onValueChange={(v) =>
                  form.setValue('status', v as CreateStudentInput['status'], {
                    shouldValidate: true,
                  })
                }
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'suspended', label: 'Suspended' },
                  { value: 'graduated', label: 'Graduated' },
                  { value: 'withdrawn', label: 'Withdrawn' },
                ]}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={form.formState.isSubmitting}>
                {editing ? 'Save changes' : 'Create student'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
