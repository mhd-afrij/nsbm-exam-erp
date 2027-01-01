import * as React from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { settingsService } from '../../services/settings.service';
import type { AuditLogEntry } from '../../types/settings.types';
import type { CategorySectionProps } from './CoreAcademicSections';
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export function AuditComplianceSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  const [logs, setLogs] = React.useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');

  const loadAuditLogs = React.useCallback(async (q?: string) => {
    setLoading(true);
    try {
      const list = await settingsService.listAuditLogs(q);
      setLogs(list);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAuditLogs();
  }, [loadAuditLogs]);

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Audit & Compliance"
        description="Log retention policies, immutable archival, and live institutional audit trail preview."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('audit') : undefined}
      />

      <SettingsCard title="Retention & Archival Policy">
        <SettingsRow
          label="Audit log retention (days)"
          description="UGC compliance recommends 7 years (2,555 days)."
        >
          <Input
            type="number"
            min={90}
            max={3650}
            value={Number(values.retentionDays ?? 2555)}
            onChange={(e) => onChange('retentionDays', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Immutable WORM archive"
          description="Prevent deletion or modification of historical audit records."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.immutableArchive)}
              onCheckedChange={(v) => onChange('immutableArchive', v)}
              disabled={disabled}
              label="Immutable archive"
            />
          </div>
        </SettingsRow>
        <SettingsRow
          label="Log sensitive read access"
          description="Record view events for student transcripts and unpublished mark sheets."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.logReadAccess)}
              onCheckedChange={(v) => onChange('logReadAccess', v)}
              disabled={disabled}
              label="Log sensitive read access"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Compliance export format">
          <SelectField
            label=""
            value={String(values.exportFormat ?? 'json')}
            onValueChange={(v) => onChange('exportFormat', v)}
            disabled={disabled}
            options={[
              { value: 'json', label: 'JSON Lines (NDJSON)' },
              { value: 'csv', label: 'CSV (Spreadsheet)' },
            ]}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard
        title="Live Audit Log Preview"
        description="Most recent governance and system events from /api/v1/audit-logs."
      >
        <div className="py-4">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadAuditLogs(search);
                }}
                placeholder="Search action or actor..."
                className="h-9 w-full rounded-control border border-border-strong bg-card pl-8 pr-3 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-focus/20"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadAuditLogs(search)}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </div>

          <div className="overflow-x-auto rounded-control border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-surface">
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <div className="h-5 w-1/2 animate-pulse rounded bg-surface" />
                    </TableCell>
                  </TableRow>
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-ink-secondary">
                      No audit events returned.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.slice(0, 15).map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <Badge variant="submitted">{entry.action}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[12px] text-ink-primary">
                        {entry.entityType}
                        {entry.entityId ? `:${entry.entityId.slice(0, 8)}` : ''}
                      </TableCell>
                      <TableCell className="text-ink-secondary">
                        {entry.actorName ?? entry.actorEmail ?? 'System'}
                      </TableCell>
                      <TableCell className="tabular-nums text-ink-secondary">
                        {formatDateTime(entry.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
