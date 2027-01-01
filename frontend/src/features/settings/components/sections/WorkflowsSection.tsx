import { ROLES, type Role } from '@nsbm/shared';
import { ArrowRight, Clock, Lock, Unlock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import { DEFAULT_WORKFLOW_PIPELINES } from '../../data/settings-defaults';
import type { WorkflowPipeline, WorkflowStage } from '../../types/settings.types';
import {
  SettingsCard,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export interface WorkflowsSectionProps {
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  disabled?: boolean;
  onOpenHistory?: (key: string) => void;
}

const ROLE_OPTIONS = ROLES.map((r) => ({
  value: r,
  label: r.replace(/_/g, ' '),
}));

export function WorkflowsSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: WorkflowsSectionProps) {
  const pipelines: WorkflowPipeline[] = Array.isArray(values.pipelines)
    ? (values.pipelines as WorkflowPipeline[])
    : DEFAULT_WORKFLOW_PIPELINES;

  const updatePipeline = (pipelineId: string, updater: (p: WorkflowPipeline) => WorkflowPipeline) => {
    const next = pipelines.map((p) => (p.id === pipelineId ? updater(p) : p));
    onChange('pipelines', next);
  };

  const updateStage = (
    pipelineId: string,
    stageId: string,
    patch: Partial<WorkflowStage>,
  ) => {
    updatePipeline(pipelineId, (p) => ({
      ...p,
      stages: p.stages.map((s) => (s.id === stageId ? { ...s, ...patch } : s)),
    }));
  };

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Visual Workflow Configuration"
        description="Configure all 6 institutional examination pipelines. Mandatory governance stages are locked to preserve UGC compliance."
        highImpact
        onOpenHistory={onOpenHistory ? () => onOpenHistory('workflows') : undefined}
      />

      <div className="space-y-4">
        {pipelines.map((pipeline) => (
          <SettingsCard key={pipeline.id}>
            <div className="py-4">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-ink-primary">{pipeline.name}</h3>
                    <Badge variant={pipeline.enabled ? 'approved' : 'neutral'}>
                      {pipeline.enabled ? 'Active' : 'Paused'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[12px] text-ink-secondary">{pipeline.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-ink-secondary">Pipeline enabled</span>
                  <ToggleSwitch
                    checked={pipeline.enabled}
                    disabled={disabled}
                    onCheckedChange={(v) =>
                      updatePipeline(pipeline.id, (p) => ({ ...p, enabled: v }))
                    }
                    label={`Toggle ${pipeline.name}`}
                  />
                </div>
              </div>

              {/* Visual horizontal pipeline stages */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
                {pipeline.stages.map((stage, idx) => (
                  <div key={stage.id} className="flex flex-1 items-center gap-2">
                    <div
                      className={cn(
                        'flex h-full w-full flex-col justify-between rounded-control border p-3',
                        stage.mandatory
                          ? 'border-brand-primary/30 bg-brand-primary-light/40'
                          : 'border-border bg-surface/50',
                      )}
                    >
                      <div>
                        <div className="mb-2 flex items-start justify-between gap-2">
                          <span className="text-[11px] font-semibold text-ink-secondary">
                            Stage {stage.order}
                          </span>
                          <span
                            title={
                              stage.mandatory
                                ? 'Mandatory compliance stage (locked)'
                                : 'Optional stage'
                            }
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                              stage.mandatory
                                ? 'bg-brand-primary text-white'
                                : 'bg-surface text-ink-secondary border border-border',
                            )}
                          >
                            {stage.mandatory ? (
                              <>
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>Mandatory</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>Optional</span>
                              </>
                            )}
                          </span>
                        </div>
                        <p className="mb-3 text-[13px] font-semibold text-ink-primary">
                          {stage.name}
                        </p>
                      </div>

                      <div className="space-y-2.5 border-t border-border/80 pt-2.5">
                        <SelectField
                          label="Assigned role"
                          value={stage.assignedRole}
                          disabled={disabled}
                          onValueChange={(val) =>
                            updateStage(pipeline.id, stage.id, { assignedRole: val as Role })
                          }
                          options={ROLE_OPTIONS}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            label="SLA (hours)"
                            type="number"
                            min={1}
                            max={720}
                            className="tabular-nums"
                            value={stage.slaHours}
                            disabled={disabled}
                            onChange={(e) =>
                              updateStage(pipeline.id, stage.id, {
                                slaHours: Number(e.target.value),
                              })
                            }
                          />
                          <div className="flex flex-col justify-end pb-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                Escalate
                              </span>
                              <ToggleSwitch
                                checked={stage.autoEscalate}
                                disabled={disabled}
                                onCheckedChange={(v) =>
                                  updateStage(pipeline.id, stage.id, { autoEscalate: v })
                                }
                                label={`Auto escalate ${stage.name}`}
                              />
                            </div>
                          </div>
                        </div>
                        {stage.autoEscalate && (
                          <SelectField
                            label="Escalate to"
                            value={stage.escalationRole ?? 'HEAD_OF_EXAMINATIONS'}
                            disabled={disabled}
                            onValueChange={(val) =>
                              updateStage(pipeline.id, stage.id, {
                                escalationRole: val as Role,
                              })
                            }
                            options={ROLE_OPTIONS}
                          />
                        )}
                      </div>
                    </div>
                    {idx < pipeline.stages.length - 1 && (
                      <ArrowRight
                        className="hidden h-4 w-4 shrink-0 text-ink-muted lg:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </SettingsCard>
        ))}
      </div>
    </div>
  );
}
