'use client';

import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Shield, Trash2 } from 'lucide-react';
import {
  PERMISSIONS,
  ROLES,
  SCOPE_TYPES,
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type Role,
  type RoleAssignmentInput,
  type ScopeType,
  type UpdateUserInput,
} from '@nsbm/shared';
import {
  ApiError,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  buildQuery,
  type PaginatedResponse,
} from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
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

interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  status: 'active' | 'locked' | 'disabled';
  mfaEnabled?: boolean;
  roles: Array<{
    role: Role;
    scopeType: ScopeType;
    scopeId?: string | null;
  }>;
}

export default function UsersPage() {
  const { hasAnyPermission } = useAuth();
  const toast = useToast();
  const canManage = hasAnyPermission([
    PERMISSIONS.AUTH_MANAGE_USERS,
    PERMISSIONS.USERS_WRITE,
    PERMISSIONS.USERS_MANAGE_ROLES,
  ]);

  const [users, setUsers] = React.useState<UserRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<UserRecord | null>(null);
  const [roleUser, setRoleUser] = React.useState<UserRecord | null>(null);
  const [roleAssignments, setRoleAssignments] = React.useState<RoleAssignmentInput[]>([]);
  const [newRole, setNewRole] = React.useState<Role>('EXAMINATION_OFFICER');
  const [newScopeType, setNewScopeType] = React.useState<ScopeType>('university');
  const [newScopeId, setNewScopeId] = React.useState('');
  const [savingRoles, setSavingRoles] = React.useState(false);

  const loadUsers = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      const res = await apiGet<PaginatedResponse<UserRecord> | UserRecord[]>(`/api/v1/users${qs}`);
      if (Array.isArray(res)) {
        setUsers(res);
        setTotal(res.length);
      } else {
        setUsers(res.items ?? []);
        setTotal(res.total ?? res.items?.length ?? 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  React.useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const createForm = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: '',
      fullName: '',
      password: '',
      roles: [{ role: 'EXAMINATION_OFFICER', scopeType: 'university' }],
    },
  });

  const editForm = useForm<UpdateUserInput>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { fullName: '', status: 'active' },
  });

  const handleCreateUser = async (values: CreateUserInput) => {
    try {
      await apiPost('/api/v1/users', values);
      toast.success('User created');
      setCreateOpen(false);
      createForm.reset();
      await loadUsers();
    } catch (err) {
      toast.error('Create user failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const openEditUser = (u: UserRecord) => {
    setEditingUser(u);
    editForm.reset({ fullName: u.fullName, status: u.status });
  };

  const handleUpdateUser = async (values: UpdateUserInput) => {
    if (!editingUser) return;
    try {
      await apiPatch(`/api/v1/users/${editingUser.id}`, values);
      toast.success('User updated');
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      toast.error('Update failed', err instanceof ApiError ? err.message : 'Try again.');
    }
  };

  const openRoleManager = (u: UserRecord) => {
    setRoleUser(u);
    setRoleAssignments(
      u.roles.map((r) => ({
        role: r.role,
        scopeType: r.scopeType,
        scopeId: r.scopeId ?? undefined,
      })),
    );
    setNewScopeId('');
  };

  const addRoleAssignment = () => {
    setRoleAssignments((prev) => [
      ...prev,
      {
        role: newRole,
        scopeType: newScopeType,
        scopeId: newScopeId.trim() ? newScopeId.trim() : null,
      },
    ]);
    setNewScopeId('');
  };

  const removeRoleAssignment = (idx: number) => {
    setRoleAssignments((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveRoles = async () => {
    if (!roleUser) return;
    setSavingRoles(true);
    try {
      await apiPut(`/api/v1/users/${roleUser.id}/roles`, { roles: roleAssignments });
      toast.success('Roles updated');
      setRoleUser(null);
      await loadUsers();
    } catch (err) {
      toast.error('Role update failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSavingRoles(false);
    }
  };

  const columns: ColumnDef<UserRecord>[] = [
    {
      accessorKey: 'fullName',
      header: 'Name',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink-primary">{row.original.fullName}</p>
          <p className="text-[12px] text-ink-secondary">{row.original.email}</p>
        </div>
      ),
    },
    {
      id: 'roles',
      header: 'Roles & scopes',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1.5">
          {row.original.roles?.length ? (
            row.original.roles.map((r, i) => (
              <Badge key={`${r.role}-${i}`} variant="submitted">
                {r.role.replace(/_/g, ' ')} ({r.scopeType})
              </Badge>
            ))
          ) : (
            <span className="text-ink-muted">None</span>
          )}
        </div>
      ),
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
        canManage ? (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openEditUser(row.original)}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openRoleManager(row.original)}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Roles</span>
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users & roles"
        description="Manage staff accounts, statuses, and scoped role assignments."
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create user</span>
            </Button>
          ) : undefined
        }
      />

      {/* Filters */}
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="Search users"
            type="search"
            placeholder="Name or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <SelectField
            label="Account status"
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'locked', label: 'Locked' },
              { value: 'disabled', label: 'Disabled' },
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
        data={users}
        total={total}
        page={page}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={() => void loadUsers()}
        getRowId={(r) => r.id}
        emptyTitle="No users found"
        emptyDescription="Create a user account to grant access to the ERP."
      />

      {/* Create User Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create user</DialogTitle>
            <DialogDescription>
              Passwords must be at least 12 characters. Roles can be adjusted after creation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(handleCreateUser)} className="space-y-4">
            <Input
              label="Full name"
              required
              error={createForm.formState.errors.fullName?.message}
              {...createForm.register('fullName')}
            />
            <Input
              label="University email"
              type="email"
              required
              error={createForm.formState.errors.email?.message}
              {...createForm.register('email')}
            />
            <Input
              label="Temporary password"
              type="password"
              required
              helperText="Minimum 12 characters."
              error={createForm.formState.errors.password?.message}
              {...createForm.register('password')}
            />
            <SelectField
              label="Initial role"
              required
              value={createForm.watch('roles.0.role') ?? 'EXAMINATION_OFFICER'}
              onValueChange={(v) =>
                createForm.setValue('roles', [{ role: v as Role, scopeType: 'university' }])
              }
              options={ROLES.map((r) => ({ value: r, label: r.replace(/_/g, ' ') }))}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={createForm.formState.isSubmitting}>
                Create user
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={Boolean(editingUser)} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit user</DialogTitle>
            <DialogDescription>{editingUser?.email}</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(handleUpdateUser)} className="space-y-4">
            <Input
              label="Full name"
              required
              error={editForm.formState.errors.fullName?.message}
              {...editForm.register('fullName')}
            />
            <SelectField
              label="Account status"
              required
              value={editForm.watch('status') ?? 'active'}
              onValueChange={(v) =>
                editForm.setValue('status', v as 'active' | 'locked' | 'disabled')
              }
              options={[
                { value: 'active', label: 'Active' },
                { value: 'locked', label: 'Locked' },
                { value: 'disabled', label: 'Disabled' },
              ]}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingUser(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={editForm.formState.isSubmitting}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manage Roles Dialog */}
      <Dialog open={Boolean(roleUser)} onOpenChange={(open) => !open && setRoleUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage roles &amp; scopes</DialogTitle>
            <DialogDescription>
              Assign one or more roles and organisational scopes for {roleUser?.fullName}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              {roleAssignments.length === 0 ? (
                <p className="text-[13px] text-ink-secondary">No roles currently assigned.</p>
              ) : (
                roleAssignments.map((r, idx) => (
                  <div
                    key={`${r.role}-${r.scopeType}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-control border border-border bg-surface px-3 py-2 text-[13px]"
                  >
                    <div>
                      <span className="font-medium text-ink-primary">
                        {r.role.replace(/_/g, ' ')}
                      </span>
                      <span className="ml-2 text-ink-secondary">
                        ({r.scopeType}{r.scopeId ? `: ${r.scopeId}` : ''})
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeRoleAssignment(idx)}
                      aria-label={`Remove ${r.role}`}
                      className="text-status-rejected"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-control border border-border p-3 space-y-3">
              <p className="text-[13px] font-semibold text-ink-primary">Add role assignment</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SelectField
                  label="Role"
                  value={newRole}
                  onValueChange={(v) => setNewRole(v as Role)}
                  options={ROLES.map((r) => ({ value: r, label: r.replace(/_/g, ' ') }))}
                />
                <SelectField
                  label="Scope type"
                  value={newScopeType}
                  onValueChange={(v) => setNewScopeType(v as ScopeType)}
                  options={SCOPE_TYPES.map((s) => ({ value: s, label: s }))}
                />
              </div>
              {newScopeType !== 'university' && (
                <Input
                  label="Scope ID (UUID)"
                  placeholder="Optional faculty, department, or programme UUID"
                  value={newScopeId}
                  onChange={(e) => setNewScopeId(e.target.value)}
                />
              )}
              <Button variant="secondary" size="sm" onClick={addRoleAssignment}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add role</span>
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleUser(null)}>
              Cancel
            </Button>
            <Button onClick={() => void saveRoles()} isLoading={savingRoles}>
              Save roles
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
