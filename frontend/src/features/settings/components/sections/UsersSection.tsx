import * as React from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { ROLES, type Role } from '@nsbm/shared';
import { formatDateTime } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { settingsService } from '../../services/settings.service';
import type { SettingsUser } from '../../types/settings.types';
import {
  SettingsCard,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export interface UsersSectionProps {
  disabled?: boolean;
}

function extractPrimaryRole(user: SettingsUser): Role {
  if (!user.roles || user.roles.length === 0) return 'LECTURER';
  const first = user.roles[0];
  return typeof first === 'string' ? first : first.role;
}

export function UsersSection({ disabled }: UsersSectionProps) {
  const toast = useToast();
  const [users, setUsers] = React.useState<SettingsUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);

  const loadUsers = React.useCallback(async (query?: string) => {
    setLoading(true);
    try {
      const list = await settingsService.listUsers(query);
      setUsers(list);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleToggleStatus = async (user: SettingsUser) => {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    setBusyUserId(user.id);
    try {
      await settingsService.updateUserStatus(user.id, nextStatus);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u)),
      );
      toast.success(
        `User ${nextStatus === 'active' ? 'activated' : 'deactivated'}`,
        user.fullName,
      );
    } catch {
      toast.error('Status update failed', `Could not update ${user.fullName}.`);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRoleChange = async (user: SettingsUser, role: Role) => {
    setBusyUserId(user.id);
    try {
      await settingsService.assignUserRole(user.id, role);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, roles: [{ role }] } : u)),
      );
      toast.success('Role updated', `${user.fullName} assigned ${role.replace(/_/g, ' ')}.`);
    } catch {
      toast.error('Role assignment failed', `Could not update role for ${user.fullName}.`);
    } finally {
      setBusyUserId(null);
    }
  };

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [users, search]);

  const roleOptions = React.useMemo(
    () => ROLES.map((r) => ({ value: r, label: r.replace(/_/g, ' ') })),
    [],
  );

  return (
    <div>
      <SettingsSectionHeader
        title="Users & Access"
        description="Live account activation, deactivation, and primary role assignment."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadUsers(search)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        }
      />

      <SettingsCard>
        <div className="py-4">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by name or email..."
                className="h-9 w-full rounded-control border border-border-strong bg-card pl-8 pr-3 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-focus/20"
              />
            </div>
            <p className="text-[12px] text-ink-secondary">
              Showing {filtered.length} {filtered.length === 1 ? 'account' : 'accounts'}
            </p>
          </div>

          <div className="overflow-x-auto rounded-control border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-surface">
                  <TableHead>User</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Primary role</TableHead>
                  <TableHead>Last active</TableHead>
                  <TableHead className="text-right">Active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={5}>
                        <div className="h-5 w-2/3 animate-pulse rounded bg-surface" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-ink-secondary">
                      No matching users found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((u) => {
                    const primaryRole = extractPrimaryRole(u);
                    const isBusy = busyUserId === u.id;
                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="min-w-0">
                            <p className="font-medium text-ink-primary">{u.fullName}</p>
                            <p className="text-[12px] text-ink-secondary">{u.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={u.status} />
                        </TableCell>
                        <TableCell className="w-52">
                          <SelectField
                            label=""
                            value={primaryRole}
                            disabled={disabled || isBusy}
                            onValueChange={(val) => void handleRoleChange(u, val as Role)}
                            options={roleOptions}
                          />
                        </TableCell>
                        <TableCell className="tabular-nums text-ink-secondary">
                          {formatDateTime(u.lastLoginAt ?? u.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end">
                            <ToggleSwitch
                              checked={u.status === 'active'}
                              disabled={disabled || isBusy}
                              onCheckedChange={() => void handleToggleStatus(u)}
                              label={`Toggle active status for ${u.fullName}`}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
