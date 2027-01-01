import * as React from 'react';
import { AlertCircle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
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
import { useToast } from '@/components/ui/Toast';
import { DEFAULT_GRADE_BANDS } from '../../data/settings-defaults';
import { settingsService } from '../../services/settings.service';
import type { BandValidationIssue, GradeBand, GradeScaleVersion } from '../../types/settings.types';
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
} from './SettingsFormPrimitives';

export interface GradingSectionProps {
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  gradeScales: GradeScaleVersion[];
  onRefreshScales: () => Promise<void>;
  disabled?: boolean;
  onOpenHistory?: (key: string) => void;
}

export function validateGradeBands(bands: GradeBand[]): BandValidationIssue[] {
  const issues: BandValidationIssue[] = [];
  if (bands.length === 0) {
    issues.push({ index: -1, message: 'At least one grade band is required.' });
    return issues;
  }

  const seenGrades = new Set<string>();
  const sorted = bands.map((b, idx) => ({ ...b, idx })).sort((a, b) => a.minMark - b.minMark);

  for (const item of sorted) {
    const label = item.grade.trim();
    if (!label) {
      issues.push({ index: item.idx, message: `Row ${item.idx + 1}: Grade label is required.` });
    } else if (seenGrades.has(label.toUpperCase())) {
      issues.push({ index: item.idx, message: `Duplicate grade "${label}".` });
    }
    seenGrades.add(label.toUpperCase());

    if (item.minMark < 0 || item.maxMark > 100 || item.minMark > item.maxMark) {
      issues.push({
        index: item.idx,
        message: `Grade ${label || item.idx + 1}: Range ${item.minMark}–${item.maxMark} must be within 0–100 with min ≤ max.`,
      });
    }
    if (item.gradePoint < 0 || item.gradePoint > 4.5) {
      issues.push({
        index: item.idx,
        message: `Grade ${label || item.idx + 1}: Grade point must be between 0.00 and 4.50.`,
      });
    }
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    if (curr.maxMark >= next.minMark) {
      issues.push({
        index: next.idx,
        message: `Overlap detected: "${curr.grade}" (${curr.minMark}–${curr.maxMark}) overlaps "${next.grade}" (${next.minMark}–${next.maxMark}).`,
      });
    } else if (curr.maxMark + 1 < next.minMark) {
      issues.push({
        index: next.idx,
        message: `Gap detected between "${curr.grade}" (ends ${curr.maxMark}) and "${next.grade}" (starts ${next.minMark}).`,
      });
    }
  }

  return issues;
}

export function GradingSection({
  values,
  onChange,
  gradeScales,
  onRefreshScales,
  disabled,
  onOpenHistory,
}: GradingSectionProps) {
  const toast = useToast();
  const [scaleName, setScaleName] = React.useState('NSBM Standard 4.0 Scale (2027)');
  const [bands, setBands] = React.useState<GradeBand[]>(DEFAULT_GRADE_BANDS);
  const [creating, setCreating] = React.useState(false);
  const [activatingId, setActivatingId] = React.useState<string | null>(null);

  const issues = React.useMemo(() => validateGradeBands(bands), [bands]);
  const hasErrors = issues.length > 0;

  const updateBand = (idx: number, field: keyof GradeBand, raw: string) => {
    setBands((prev) =>
      prev.map((b, i) =>
        i === idx ? { ...b, [field]: field === 'grade' ? raw : Number(raw) } : b,
      ),
    );
  };

  const handleCreateScale = async () => {
    if (!scaleName.trim()) {
      toast.error('Scale name required', 'Provide a version name for the new grade scale.');
      return;
    }
    if (hasErrors) {
      toast.error('Resolve band validation errors', issues[0]?.message);
      return;
    }
    setCreating(true);
    try {
      await settingsService.createGradeScale({ name: scaleName.trim(), bands });
      toast.success('Grade scale version created', `"${scaleName.trim()}" is now saved.`);
      await onRefreshScales();
    } catch {
      toast.error('Save failed', 'Could not create grade scale version.');
    } finally {
      setCreating(false);
    }
  };

  const handleActivateScale = async (id: string, name: string) => {
    setActivatingId(id);
    try {
      await settingsService.activateGradeScale(id);
      toast.success('Active grade scale updated', `"${name}" is now active for new cohorts.`);
      await onRefreshScales();
    } catch {
      toast.error('Activation failed', 'Unable to activate this grade scale.');
    } finally {
      setActivatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Grading & GPA Scale"
        description="Configure GPA calculation rules, edit grade boundaries with overlap validation, and manage versioned scales."
        highImpact
        onOpenHistory={onOpenHistory ? () => onOpenHistory('grading') : undefined}
      />

      <SettingsCard title="GPA Calculation Policy">
        <SettingsRow label="Maximum GPA scale" description="Standard 4.00 or 4.20 scale.">
          <SelectField
            label=""
            value={String(values.gpaScaleMax ?? 4.0)}
            onValueChange={(v) => onChange('gpaScaleMax', Number(v))}
            disabled={disabled}
            options={[
              { value: '4', label: '4.00 Scale (Standard)' },
              { value: '4.2', label: '4.20 Scale (Honours)' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="GPA rounding mode" description="Applied to semester and cumulative GPA.">
          <SelectField
            label=""
            value={String(values.roundingMode ?? 'half_up')}
            onValueChange={(v) => onChange('roundingMode', v)}
            disabled={disabled}
            options={[
              { value: 'half_up', label: 'Round half up (standard)' },
              { value: 'truncate', label: 'Truncate at decimal places' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Default pass mark" description="Minimum mark required to pass a module.">
          <Input
            type="number"
            min={0}
            max={100}
            value={Number(values.passMarkDefault ?? 40)}
            onChange={(e) => onChange('passMarkDefault', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Repeat module CGPA rule"
          description="How repeated attempts affect cumulative GPA."
        >
          <SelectField
            label=""
            value={String(values.includeRepeatInCgpa ?? 'highest')}
            onValueChange={(v) => onChange('includeRepeatInCgpa', v)}
            disabled={disabled}
            options={[
              { value: 'highest', label: 'Use highest grade achieved' },
              { value: 'latest', label: 'Use latest attempt only' },
              { value: 'capped_c', label: 'Cap repeat grade at C (2.00)' },
            ]}
          />
        </SettingsRow>
      </SettingsCard>

      {/* Interactive Grade Boundaries Editor */}
      <SettingsCard
        title="Interactive Grade Boundaries Editor"
        description="Grade scales are versioned so historical transcripts retain their original calculation rules."
        footer={
          <Button
            size="sm"
            onClick={handleCreateScale}
            disabled={disabled || hasErrors}
            isLoading={creating}
            loadingText="Publishing..."
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create new scale version</span>
          </Button>
        }
      >
        <div className="space-y-4 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <Input
                label="New scale version name"
                value={scaleName}
                onChange={(e) => setScaleName(e.target.value)}
                disabled={disabled}
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={disabled}
              onClick={() =>
                setBands((prev) => [
                  ...prev,
                  { grade: '', minMark: 0, maxMark: 0, gradePoint: 0 },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add band</span>
            </Button>
          </div>

          {/* Validation Banner */}
          {hasErrors ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-control border border-status-rejected-border bg-status-rejected-bg p-3 text-[12px] text-status-rejected"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold">Boundary validation failed ({issues.length})</p>
                <ul className="list-disc pl-4">
                  {issues.slice(0, 3).map((iss, i) => (
                    <li key={i}>{iss.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-control border border-status-approved-border bg-status-approved-bg px-3 py-2 text-[12px] text-status-approved">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>All {bands.length} grade boundaries cover 0–100 with zero overlaps.</span>
            </div>
          )}

          <div className="overflow-x-auto rounded-control border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-surface">
                  <TableHead>Grade</TableHead>
                  <TableHead>Min mark</TableHead>
                  <TableHead>Max mark</TableHead>
                  <TableHead>Grade point</TableHead>
                  <TableHead className="text-right">Remove</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bands.map((band, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="w-28">
                      <Input
                        value={band.grade}
                        disabled={disabled}
                        onChange={(e) => updateBand(idx, 'grade', e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="w-32">
                      <Input
                        type="number"
                        className="tabular-nums"
                        value={band.minMark}
                        disabled={disabled}
                        onChange={(e) => updateBand(idx, 'minMark', e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="w-32">
                      <Input
                        type="number"
                        className="tabular-nums"
                        value={band.maxMark}
                        disabled={disabled}
                        onChange={(e) => updateBand(idx, 'maxMark', e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="w-32">
                      <Input
                        type="number"
                        step="0.1"
                        className="tabular-nums"
                        value={band.gradePoint}
                        disabled={disabled}
                        onChange={(e) => updateBand(idx, 'gradePoint', e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={disabled || bands.length <= 1}
                        onClick={() => setBands((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove band ${band.grade || idx + 1}`}
                        className="text-status-rejected"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </SettingsCard>

      {/* Historical Grade Scales Viewer */}
      <SettingsCard
        title="Historical & Versioned Grade Scales"
        description="Published scales linked to past and current cohorts."
      >
        <div className="py-4">
          {gradeScales.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">
              No saved grade scale versions returned from the server yet. Create a version above to
              initialize.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {gradeScales.map((scale) => (
                <div
                  key={scale.id}
                  className="rounded-control border border-border bg-surface/40 p-3.5"
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink-primary">{scale.name}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {scale.createdAt ? `Created ${formatDateTime(scale.createdAt)}` : 'Versioned scale'}
                      </p>
                    </div>
                    {scale.isActive ? (
                      <Badge variant="approved">Active</Badge>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        isLoading={activatingId === scale.id}
                        onClick={() => handleActivateScale(scale.id, scale.name)}
                      >
                        Set active
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {scale.bands?.map((b, i) => (
                      <span
                        key={i}
                        className="rounded border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-ink-primary"
                      >
                        {b.grade}: {b.minMark}–{b.maxMark} ({b.gradePoint.toFixed(1)})
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </SettingsCard>
    </div>
  );
}
