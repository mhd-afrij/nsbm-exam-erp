import * as React from 'react';
import { Activity, Database, HardDrive, RefreshCw, Server } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { MetricCard } from '@/components/ui/Card';
import { settingsService } from '../../services/settings.service';
import type { SystemInfoResponse } from '../../types/settings.types';
import { SettingsCard, SettingsRow, SettingsSectionHeader } from './SettingsFormPrimitives';

function formatUptime(seconds: number): string {
  if (!seconds || seconds < 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function SystemInfoSection() {
  const [info, setInfo] = React.useState<SystemInfoResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadInfo = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await settingsService.getSystemInfo();
      setInfo(res);
    } catch {
      setError('Live /api/v1/settings/system-info telemetry is currently unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="System Information"
        description="Live runtime health, API version, database connectivity, and storage diagnostics."
        actions={
          <Button
            variant="outline"
            size="sm"
            isLoading={loading}
            onClick={() => void loadInfo()}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Check health</span>
          </Button>
        }
      />

      {error && (
        <div className="rounded-control border border-status-review-border bg-status-review-bg px-4 py-3 text-[13px] text-status-review">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="API Status"
          value={info?.status ? info.status.toUpperCase() : loading ? '...' : 'UNKNOWN'}
          detail={info ? `Env: ${info.environment}` : 'Awaiting probe'}
          icon={<Activity className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Uptime"
          value={info ? formatUptime(info.uptimeSeconds) : '—'}
          detail={info?.version ? `Build ${info.version}` : undefined}
          icon={<Server className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Database"
          value={info?.database?.status ?? '—'}
          detail={
            info?.database?.latencyMs !== undefined
              ? `${info.database.latencyMs} ms latency`
              : undefined
          }
          icon={<Database className="h-4 w-4" aria-hidden="true" />}
        />
        <MetricCard
          label="Storage"
          value={info?.storage?.status ?? '—'}
          detail={
            info?.storage?.usedPercent !== undefined
              ? `${info.storage.usedPercent}% capacity used`
              : undefined
          }
          icon={<HardDrive className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <SettingsCard title="Service Diagnostics">
        <SettingsRow label="Platform version">
          <span className="font-mono text-[13px] text-ink-primary">{info?.version ?? '1.0.0'}</span>
        </SettingsRow>
        <SettingsRow label="Runtime">
          <span className="font-mono text-[13px] text-ink-primary">
            {info?.nodeVersion ?? 'Node.js LTS'}
          </span>
        </SettingsRow>
        <SettingsRow label="Redis cache">
          <StatusBadge status={info?.redis?.status === 'up' || info?.redis?.status === 'healthy' ? 'approved' : 'neutral'} />
        </SettingsRow>
        <SettingsRow label="Last health check">
          <span className="tabular-nums text-[13px] text-ink-secondary">
            {formatDateTime(info?.timestamp)}
          </span>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}
