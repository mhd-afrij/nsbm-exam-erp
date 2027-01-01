import * as React from 'react';
import { Check, Lock, Search, ShieldCheck } from 'lucide-react';
import { ALL_PERMISSIONS, type Permission, type Role } from '@nsbm/shared';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import type { RoleDefinition } from '../../types/settings.types';
import { SettingsCard, SettingsSectionHeader } from './SettingsFormPrimitives';

export interface RolesPermissionsSectionProps {
  roles: RoleDefinition[];
  onTogglePermission: (role: Role, permission: Permission) => void;
  disabled?: boolean;
}

export function RolesPermissionsSection({
  roles,
  onTogglePermission,
  disabled,
}: RolesPermissionsSectionProps) {
  const [search, setSearch] = React.useState('');

  const filteredPermissions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ALL_PERMISSIONS;
    return ALL_PERMISSIONS.filter((p) => p.toLowerCase().includes(q));
  }, [search]);

  return (
    <div className="space-y-4">
      <SettingsSectionHeader
        title="Roles & Permissions Matrix"
        description="Configure capability assignments across all 13 institutional roles. Super Admin retains full governance access."
        highImpact
      />

      <SettingsCard>
        <div className="py-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter permissions (e.g. grade, paper)..."
                className="h-9 w-full rounded-control border border-border-strong bg-card pl-8 pr-3 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-focus/20"
              />
            </div>
            <div className="flex items-center gap-2 text-[12px] text-ink-secondary">
              <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              <span>{roles.length} roles • {filteredPermissions.length} permissions</span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-control border border-border">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-border bg-surface">
                  <th className="sticky left-0 z-20 min-w-[200px] border-r border-border bg-surface px-3 py-2.5 font-semibold text-ink-primary">
                    Permission code
                  </th>
                  {roles.map((r) => (
                    <th
                      key={r.role}
                      className="min-w-[115px] px-2.5 py-2.5 text-center font-semibold text-ink-primary"
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span className="leading-tight">{r.label}</span>
                        {r.mfaRequired && (
                          <Badge variant="verified" className="px-1.5 py-0 text-[10px]">
                            MFA
                          </Badge>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {filteredPermissions.map((perm) => (
                  <tr key={perm} className="hover:bg-surface/50">
                    <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2 font-mono text-[11px] font-medium text-ink-primary">
                      {perm}
                    </td>
                    {roles.map((r) => {
                      const isSuperAdmin = r.role === 'SUPER_ADMIN';
                      const granted = isSuperAdmin || r.permissions.includes(perm);
                      return (
                        <td key={`${r.role}-${perm}`} className="px-2 py-2 text-center">
                          <button
                            type="button"
                            disabled={disabled || isSuperAdmin}
                            onClick={() => onTogglePermission(r.role, perm)}
                            aria-label={`${granted ? 'Revoke' : 'Grant'} ${perm} for ${r.label}`}
                            className={cn(
                              'inline-flex h-6 w-6 items-center justify-center rounded-[6px] border transition-colors',
                              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                              granted
                                ? 'border-brand-blue bg-brand-blue text-white'
                                : 'border-border-strong bg-card text-transparent hover:border-brand-blue/60',
                              (disabled || isSuperAdmin) && 'cursor-not-allowed opacity-60',
                            )}
                          >
                            {isSuperAdmin ? (
                              <Lock className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
