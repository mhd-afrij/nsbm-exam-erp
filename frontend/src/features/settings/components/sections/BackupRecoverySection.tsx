import * as React from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { settingsService } from '../../services/settings.service';
import type { CategorySettingsMap } from '../../types/settings.types';
import type { CategorySectionProps } from './CoreAcademicSections';
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export interface BackupRecoverySectionProps extends CategorySectionProps {
  allCategories: CategorySettingsMap;
}

export function BackupRecoverySection({
  values,
  onChange,
  disabled,
  onOpenHistory,
  allCategories,
}: BackupRecoverySectionProps) {
  const toast = useToast();
  const [exporting, setExporting] = React.useState(false);

  const handleExportSnapshot = async () => {
    setExporting(true);
    try {
      let snapshot: unknown;
      try {
        snapshot = await settingsService.exportSettings();
      } catch {
        snapshot = {
          exportedAt: new Date().toISOString(),
          source: 'client-fallback',
          categories: allCategories,
        };
      }
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nsbm-erp-settings-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Snapshot exported', 'Configuration JSON downloaded.');
    } catch {
      toast.error('Export failed', 'Unable to generate configuration snapshot.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Backup & Recovery"
        description="Automated snapshot schedules and instant configuration export."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('backup') : undefined}
        actions={
          <Button
            size="sm"
            variant="secondary"
            isLoading={exporting}
            loadingText="Exporting..."
            onClick={() => void handleExportSnapshot()}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON snapshot</span>
          </Button>
        }
      />

      <SettingsCard title="Automated Snapshot Schedule">
        <SettingsRow
          label="Enable automated backups"
          description="Take scheduled snapshots of system configuration and grade scales."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.autoBackupEnabled)}
              onCheckedChange={(v) => onChange('autoBackupEnabled', v)}
              disabled={disabled}
              label="Enable automated backups"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Snapshot cadence">
          <SelectField
            label=""
            value={String(values.backupSchedule ?? 'daily_0200')}
            onValueChange={(v) => onChange('backupSchedule', v)}
            disabled={disabled}
            options={[
              { value: 'daily_0200', label: 'Daily at 02:00 AM' },
              { value: 'weekly_sun', label: 'Weekly (Sunday 03:00 AM)' },
              { value: 'hourly', label: 'Hourly incremental' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Retain last N snapshots">
          <Input
            type="number"
            min={5}
            max={365}
            value={Number(values.retentionCount ?? 30)}
            onChange={(e) => onChange('retentionCount', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Include uploaded document metadata"
          description="Include file index checksums in configuration snapshots."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.includeAttachments)}
              onCheckedChange={(v) => onChange('includeAttachments', v)}
              disabled={disabled}
              label="Include attachment metadata"
            />
          </div>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}
