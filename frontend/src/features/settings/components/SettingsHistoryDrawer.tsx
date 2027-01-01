import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { History, RotateCcw, X } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { settingsService } from '../services/settings.service';
import type { SettingHistoryEntry } from '../types/settings.types';

export interface SettingsHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settingKey: string | null;
  onRolledBack?: () => void;
}

export function SettingsHistoryDrawer({
  open,
  onOpenChange,
  settingKey,
  onRolledBack,
}: SettingsHistoryDrawerProps) {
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
      await settingsService.rollbackSetting(settingKey, rollbackTarget.id);
      toast.success('Configuration rolled back', `Restored ${settingKey} to selected revision.`);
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
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-primary/40 backdrop-blur-[1px]" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-card shadow-xl focus:outline-none">
            <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
              <div className="space-y-1">
                <DialogPrimitive.Title className="flex items-center gap-2 text-[16px] font-semibold text-ink-primary">
                  <History className="h-4 w-4 text-brand-blue" aria-hidden="true" />
                  <span>Configuration History</span>
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-[12px] text-ink-secondary">
                  Revision audit trail for{' '}
                  <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-primary">
                    {settingKey ?? 'setting'}
                  </code>
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close history drawer"
                className="rounded-control p-1.5 text-ink-secondary hover:bg-surface hover:text-ink-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-20 animate-pulse rounded-control bg-surface" />
                  ))}
                </div>
              ) : error || entries.length === 0 ? (
                <div className="rounded-control border border-border bg-surface/60 p-6 text-center text-[13px] text-ink-secondary">
                  {error ?? 'No historical revisions recorded yet for this setting.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-control border border-border bg-card p-3.5 text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-ink-primary">
                          {entry.changedByName ?? entry.changedBy ?? 'System Administrator'}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-ink-muted">{formatDateTime(entry.changedAt)}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setRollbackTarget(entry)}
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>Restore</span>
                          </Button>
                        </div>
                      </div>
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        <div className="rounded bg-surface p-2">
                          <p className="text-[10px] font-semibold uppercase text-ink-muted">
                            Previous
                          </p>
                          <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-ink-secondary">
                            {JSON.stringify(entry.previousValue, null, 2)}
                          </pre>
                        </div>
                        <div className="rounded bg-brand-primary-light/40 p-2">
                          <p className="text-[10px] font-semibold uppercase text-brand-primary">
                            Updated
                          </p>
                          <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-ink-primary">
                            {JSON.stringify(entry.newValue, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        onOpenChange={(o) => !o && setRollbackTarget(null)}
        title="Restore configuration revision"
        description="Rolling back will overwrite the current active configuration with this historical snapshot and record an audit entry."
        confirmLabel="Restore revision"
        variant="danger"
        isLoading={rollingBack}
        onConfirm={confirmRollback}
      />
    </>
  );
}
