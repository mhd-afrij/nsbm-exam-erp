import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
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
import { settingsService } from '../services/settings.service';
import type { SettingHistoryEntry } from '../types/settings.types';

export interface SettingHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settingKey: string | null;
  onRolledBack?: () => void;
}

export function SettingHistoryModal({
  open,
  onOpenChange,
  settingKey,
  onRolledBack,
}: SettingHistoryModalProps) {
  const toast = useToast();
  const [entries, setEntries] = React.useState<SettingHistoryEntry[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [rollbackTarget, setRollbackTarget] = React.useState<SettingHistoryEntry | null>(null);
  const [rollingBack, setRollingBack] = React.useState(false);

  React.useEffect(() => {
    if (!open || !settingKey) return;
    let active = true;
    setLoading(true);
    setError(null);
    settingsService
      .getSettingHistory(settingKey)
      .then((list) => {
        if (active) setEntries(list);
      })
      .catch(() => {
        if (active) {
          setEntries([]);
          setError('No revision history available for this key yet.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, settingKey]);

  const confirmRollback = async () => {
    if (!settingKey || !rollbackTarget) return;
    setRollingBack(true);
    try {
      await settingsService.rollbackSetting(
        settingKey,
        rollbackTarget.id,
        `Rolled back to revision from ${rollbackTarget.changedAt}`,
      );
      toast.success('Configuration rolled back', `${settingKey} restored to previous value.`);
      setRollbackTarget(null);
      onOpenChange(false);
      onRolledBack?.();
    } catch {
      toast.error('Rollback failed', 'Unable to restore this configuration revision.');
    } finally {
      setRollingBack(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Configuration history</DialogTitle>
            <DialogDescription>
              Revision trail for <span className="font-mono text-ink-primary">{settingKey}</span>. You
              can restore any previous snapshot.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="space-y-2 py-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-14 animate-pulse rounded-control bg-surface" />
              ))}
            </div>
          ) : error || entries.length === 0 ? (
            <div className="rounded-control border border-border bg-surface p-6 text-center text-[13px] text-ink-secondary">
              {error ?? 'No historical revisions recorded for this setting yet.'}
            </div>
          ) : (
            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col gap-2 rounded-control border border-border bg-surface/50 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-[12px] font-medium text-ink-primary">
                      {entry.changedByName ?? entry.changedBy ?? 'System Administrator'} •{' '}
                      <span className="tabular-nums text-ink-secondary">
                        {formatDateTime(entry.changedAt)}
                      </span>
                    </p>
                    <p className="truncate font-mono text-[11px] text-ink-secondary">
                      Previous: {JSON.stringify(entry.previousValue)} → New:{' '}
                      {JSON.stringify(entry.newValue)}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRollbackTarget(entry)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Rollback</span>
                  </Button>
                </div>
              ))}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        onOpenChange={(o) => !o && setRollbackTarget(null)}
        title="Confirm configuration rollback"
        description={`Restore "${settingKey ?? ''}" to the value recorded on ${formatDateTime(rollbackTarget?.changedAt)}? This will immediately overwrite the active setting.`}
        confirmLabel="Rollback setting"
        variant="danger"
        isLoading={rollingBack}
        onConfirm={confirmRollback}
      />
    </>
  );
}
