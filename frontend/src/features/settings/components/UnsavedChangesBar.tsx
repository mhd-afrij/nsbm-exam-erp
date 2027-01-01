import * as React from 'react';
import { AlertTriangle, RotateCcw, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';

export interface UnsavedChangesBarProps {
  visible: boolean;
  sectionLabel: string;
  changedCount: number;
  highImpact?: boolean;
  isSaving: boolean;
  onDiscard: () => void;
  onSave: () => Promise<void> | void;
}

export function UnsavedChangesBar({
  visible,
  sectionLabel,
  changedCount,
  highImpact,
  isSaving,
  onDiscard,
  onSave,
}: UnsavedChangesBarProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  if (!visible) return null;

  const handleSaveClick = () => {
    if (highImpact) {
      setConfirmOpen(true);
    } else {
      void onSave();
    }
  };

  const handleConfirmedSave = async () => {
    await onSave();
    setConfirmOpen(false);
  };

  return (
    <>
      <div
        role="region"
        aria-label="Unsaved settings changes"
        className="sticky bottom-4 z-30 mt-6 flex flex-col gap-3 rounded-card border border-border-strong bg-card px-4 py-3 shadow-elevated sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-status-review-bg text-status-review">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[13px] font-semibold text-ink-primary">
              {changedCount > 0
                ? `${changedCount} unsaved ${changedCount === 1 ? 'change' : 'changes'} in ${sectionLabel}`
                : `Unsaved changes in ${sectionLabel}`}
            </p>
            <p className="text-[12px] text-ink-secondary">
              {highImpact
                ? 'This is a high-impact policy section. Saving will require confirmation.'
                : 'Save to apply changes across the university portal.'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onDiscard} disabled={isSaving}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Discard</span>
          </Button>
          <Button size="sm" onClick={handleSaveClick} isLoading={isSaving} loadingText="Saving...">
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save changes</span>
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Confirm changes to ${sectionLabel}`}
        description={`Updating ${sectionLabel.toLowerCase()} policies takes effect immediately for active staff, students, and ongoing examination workflows. Review your changes before committing.`}
        confirmLabel="Confirm & save changes"
        variant="primary"
        isLoading={isSaving}
        onConfirm={handleConfirmedSave}
      />
    </>
  );
}
