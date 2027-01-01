'use client';

import * as React from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { apiGet, buildQuery, type PaginatedResponse } from '@/lib/api-client';
import { formatDateTime } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/data-table/DataTable';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';

interface AuditLogRecord {
  id: string;
  actorId?: string | null;
  actorEmail?: string | null;
  actorName?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  outcome?: 'allowed' | 'denied' | string;
  ipAddress?: string | null;
  createdAt: string;
}

export default function AuditPage() {
  const [logs, setLogs] = React.useState<AuditLogRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [actionFilter, setActionFilter] = React.useState('');
  const [entityFilter, setEntityFilter] = React.useState('');
  const [outcomeFilter, setOutcomeFilter] = React.useState('all');
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadLogs = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = buildQuery({
        page,
        pageSize: 25,
        action: actionFilter.trim() || undefined,
        entityType: entityFilter.trim() || undefined,
        outcome: outcomeFilter !== 'all' ? outcomeFilter : undefined,
      });
      const res = await apiGet<PaginatedResponse<AuditLogRecord> | AuditLogRecord[]>(
        `/api/v1/audit-logs${qs}`,
      );
      if (Array.isArray(res)) {
        setLogs(res);
        setTotal(res.length);
      } else {
        setLogs(res.items ?? []);
        setTotal(res.total ?? res.items?.length ?? 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audit logs.');
    } finally {
      setIsLoading(false);
    }
  }, [page, actionFilter, entityFilter, outcomeFilter]);

  React.useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const columns: ColumnDef<AuditLogRecord>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Timestamp',
      cell: ({ row }) => (
        <span className="tabular-nums whitespace-nowrap text-ink-secondary">
          {formatDateTime(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: 'actor',
      header: 'Actor',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-ink-primary">
            {row.original.actorName ?? row.original.actorEmail ?? row.original.actorId ?? 'System'}
          </p>
          {row.original.ipAddress && (
            <p className="tabular-nums text-[12px] text-ink-muted">{row.original.ipAddress}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Action',
      cell: ({ row }) => <Badge variant="submitted">{row.original.action}</Badge>,
    },
    {
      id: 'entity',
      header: 'Entity',
      cell: ({ row }) => (
        <span className="text-ink-primary">
          {row.original.entityType ?? '—'}
          {row.original.entityId ? ` (${row.original.entityId.slice(0, 8)})` : ''}
        </span>
      ),
    },
    {
      accessorKey: 'outcome',
      header: 'Outcome',
      cell: ({ row }) => {
        const outcome = row.original.outcome ?? 'allowed';
        return (
          <StatusBadge
            status={outcome === 'denied' ? 'rejected' : outcome === 'allowed' ? 'approved' : outcome}
          />
        );
      },
    },
  ];

  const hasFilters = Boolean(actionFilter || entityFilter || outcomeFilter !== 'all');

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Immutable security and compliance trail of sign-ins, permission checks, and record changes."
      />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Input
            label="Action"
            type="search"
            placeholder="e.g. auth.login"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
          />
          <Input
            label="Entity type"
            type="search"
            placeholder="e.g. student, user"
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
          />
          <SelectField
            label="Outcome"
            value={outcomeFilter}
            onValueChange={(v) => {
              setOutcomeFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All outcomes' },
              { value: 'allowed', label: 'Allowed' },
              { value: 'denied', label: 'Denied' },
            ]}
          />
          <div className="flex items-end">
            {hasFilters && (
              <Button
                variant="ghost"
                onClick={() => {
                  setActionFilter('');
                  setEntityFilter('');
                  setOutcomeFilter('all');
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
        data={logs}
        total={total}
        page={page}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={() => void loadLogs()}
        getRowId={(r) => r.id}
        emptyTitle="No audit events found"
        emptyDescription="Audit records appear here as users sign in and perform actions."
      />
    </div>
  );
}
