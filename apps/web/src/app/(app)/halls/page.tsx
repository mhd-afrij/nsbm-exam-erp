'use client';

import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { Building, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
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
import { formatCount, formatDate, pluralize } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Button } from '@/components/ui/Button';
import { Card, MetricCard } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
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

interface HallRecord {
  id: string;
  code?: string | null;
  name: string;
  building: string;
  capacity: number;
  examCapacity?: number | null;
  createdAt?: string;
  _count?: {
    hallAllocations?: number;
  };
}

interface HallFormValues {
  code: string;
  name: string;
  building: string;
  capacity: string;
  examCapacity: string;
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

export default function HallsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission(PERMISSIONS.HALL_ALLOCATE);

  const [search, setSearch] = React.useState('');
  const [buildingFilter, setBuildingFilter] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [halls, setHalls] = React.useState<HallRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingHall, setEditingHall] = React.useState<HallRecord | null>(null);
  const [deletingHall, setDeletingHall] = React.useState<HallRecord | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const loadHalls = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        search: search.trim() || undefined,
        building: buildingFilter.trim() || undefined,
      });
      const res = await apiGet<PaginatedResponse<HallRecord> | { data: HallRecord[]; total: number }>(
        `/api/v1/halls${qs}`,
      );
      const norm = normalizeList(res);
      setHalls(norm.items);
      setTotal(norm.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exam halls.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, buildingFilter]);

  React.useEffect(() => {
    void loadHalls();
  }, [loadHalls]);

  const totalCapacity = React.useMemo(
    () => halls.reduce((sum, h) => sum + (Number(h.capacity) || 0), 0),
    [halls],
  );

  const totalExamCapacity = React.useMemo(
    () =>
      halls.reduce(
        (sum, h) => sum + (Number(h.examCapacity ?? h.capacity) || 0),
        0,
      ),
    [halls],
  );

  const handleDelete = async () => {
    if (!deletingHall) return;
    setIsDeleting(true);
    try {
      await apiDelete(`/api/v1/halls/${deletingHall.id}`);
      toast.success('Hall deleted', `${deletingHall.name} has been removed.`);
      setDeletingHall(null);
      await loadHalls();
    } catch (err) {
      toast.error(
        'Could not delete hall',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = React.useMemo<ColumnDef<HallRecord, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Hall',
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {row.original.code && (
                <span className="rounded bg-surface px-1.5 py-0.5 text-[12px] font-medium text-ink-secondary">
                  {row.original.code}
                </span>
              )}
              <span className="font-medium text-ink-primary">{row.original.name}</span>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'building',
        header: 'Building',
        cell: ({ row }) => <span className="text-ink-secondary">{row.original.building}</span>,
      },
      {
        accessorKey: 'capacity',
        header: 'Seating capacity',
        cell: ({ row }) => (
          <span className="tabular-nums font-medium text-ink-primary">
            {formatCount(row.original.capacity)}
          </span>
        ),
      },
      {
        id: 'examCapacity',
        header: 'Exam capacity',
        cell: ({ row }) => (
          <span className="tabular-nums text-ink-secondary">
            {formatCount(row.original.examCapacity ?? row.original.capacity)}
          </span>
        ),
      },
      {
        id: 'allocations',
        header: 'Allocations',
        cell: ({ row }) => (
          <span className="tabular-nums text-ink-secondary">
            {formatCount(row.original._count?.hallAllocations ?? 0)}
          </span>
        ),
      },
      {
        id: 'createdAt',
        header: 'Added',
        cell: ({ row }) => (
          <span className="text-ink-secondary">{formatDate(row.original.createdAt)}</span>
        ),
      },
      ...(canManage
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              cell: ({ row }: { row: { original: HallRecord } }) => (
                <div className="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${row.original.name}`}
                    onClick={() => {
                      setEditingHall(row.original);
                      setModalOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${row.original.name}`}
                    onClick={() => setDeletingHall(row.original)}
                  >
                    <Trash2 className="h-4 w-4 text-status-rejected" aria-hidden="true" />
                  </Button>
                </div>
              ),
            } satisfies ColumnDef<HallRecord, unknown>,
          ]
        : []),
    ],
    [canManage],
  );

  return (
    <div>
      <PageHeader
        title="Exam halls"
        description="Manage examination venues, buildings, and seating capacities."
        action={
          canManage ? (
            <Button
              onClick={() => {
                setEditingHall(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add hall
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <MetricCard
          label="Total halls"
          value={formatCount(total)}
          detail={pluralize(halls.length, 'hall on this page', 'halls on this page')}
          icon={<Building className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Standard capacity"
          value={formatCount(totalCapacity)}
          detail="Combined seats across listed halls"
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Exam capacity"
          value={formatCount(totalExamCapacity)}
          detail="Available seats under exam spacing"
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              aria-label="Search halls"
              placeholder="Search by hall name or building..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <Input
            aria-label="Filter by building"
            placeholder="Filter by building (e.g. Block A)"
            value={buildingFilter}
            onChange={(e) => {
              setBuildingFilter(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={halls}
        total={total}
        page={page}
        pageSize={25}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={loadHalls}
        getRowId={(r) => r.id}
        emptyTitle="No exam halls found"
        emptyDescription="Add an examination hall to begin allocating schedules and seats."
        emptyAction={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setEditingHall(null);
                setModalOpen(true);
              }}
            >
              Add hall
            </Button>
          ) : undefined
        }
      />

      <HallFormDialog
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditingHall(null);
        }}
        hall={editingHall}
        onSaved={loadHalls}
      />

      <ConfirmDialog
        open={Boolean(deletingHall)}
        onOpenChange={(open) => {
          if (!open) setDeletingHall(null);
        }}
        title="Delete exam hall"
        description={
          deletingHall
            ? `Remove "${deletingHall.name}" (${deletingHall.building})? Halls with active future allocations cannot be deleted.`
            : ''
        }
        confirmLabel="Delete hall"
        isLoading={isDeleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function HallFormDialog({
  open,
  onOpenChange,
  hall,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hall: HallRecord | null;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const isEditing = Boolean(hall);

  const [values, setValues] = React.useState<HallFormValues>({
    code: '',
    name: '',
    building: '',
    capacity: '100',
    examCapacity: '80',
  });
  const [errors, setErrors] = React.useState<Partial<Record<keyof HallFormValues, string>>>({});
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setValues({
        code: hall?.code ?? '',
        name: hall?.name ?? '',
        building: hall?.building ?? '',
        capacity: String(hall?.capacity ?? 100),
        examCapacity: String(hall?.examCapacity ?? hall?.capacity ?? 80),
      });
      setErrors({});
    }
  }, [open, hall]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof HallFormValues, string>> = {};
    if (!values.name.trim()) nextErrors.name = 'Hall name is required.';
    if (!values.building.trim()) nextErrors.building = 'Building is required.';

    const cap = Number(values.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 5000) {
      nextErrors.capacity = 'Enter a whole number between 1 and 5000.';
    }

    const examCap = values.examCapacity.trim() ? Number(values.examCapacity) : cap;
    if (!Number.isInteger(examCap) || examCap < 1 || examCap > cap) {
      nextErrors.examCapacity = 'Exam capacity must be between 1 and standard capacity.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: values.name.trim(),
        building: values.building.trim(),
        capacity: cap,
        ...(values.code.trim() ? { code: values.code.trim() } : {}),
        ...(values.examCapacity.trim() ? { examCapacity: examCap } : {}),
      };

      if (isEditing && hall) {
        await apiPatch(`/api/v1/halls/${hall.id}`, payload);
        toast.success('Hall updated', `${payload.name} has been saved.`);
      } else {
        await apiPost('/api/v1/halls', payload);
        toast.success('Hall created', `${payload.name} is ready for scheduling.`);
      }
      onOpenChange(false);
      await onSaved();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Unable to save hall details.';
      toast.error('Save failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit exam hall' : 'Add exam hall'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Update venue details and seating capacities.'
              : 'Register a new examination venue for schedule allocation.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Hall code"
              placeholder="e.g. LH-101"
              value={values.code}
              onChange={(e) => setValues((v) => ({ ...v, code: e.target.value }))}
              helperText="Optional short identifier"
            />
            <Input
              label="Building"
              placeholder="e.g. Computing Block"
              required
              value={values.building}
              onChange={(e) => setValues((v) => ({ ...v, building: e.target.value }))}
              error={errors.building}
            />
          </div>
          <Input
            label="Hall name"
            placeholder="e.g. Main Auditorium"
            required
            value={values.name}
            onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
            error={errors.name}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Standard capacity"
              type="number"
              min={1}
              max={5000}
              required
              value={values.capacity}
              onChange={(e) => setValues((v) => ({ ...v, capacity: e.target.value }))}
              error={errors.capacity}
            />
            <Input
              label="Exam capacity"
              type="number"
              min={1}
              max={5000}
              value={values.examCapacity}
              onChange={(e) => setValues((v) => ({ ...v, examCapacity: e.target.value }))}
              error={errors.examCapacity}
              helperText="Seats available with exam spacing"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} loadingText="Saving...">
              {isEditing ? 'Save changes' : 'Create hall'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
