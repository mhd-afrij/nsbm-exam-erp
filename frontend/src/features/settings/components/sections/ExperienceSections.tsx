import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import { DEFAULT_DASHBOARD_WIDGETS } from '../../data/settings-defaults';
import type { DashboardWidgetConfig } from '../../types/settings.types';
import type { CategorySectionProps } from './CoreAcademicSections';
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export function DashboardCustomizationSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  const widgets: DashboardWidgetConfig[] = Array.isArray(values.widgets)
    ? (values.widgets as DashboardWidgetConfig[])
    : DEFAULT_DASHBOARD_WIDGETS;

  const updateWidget = (id: string, patch: Partial<DashboardWidgetConfig>) => {
    const next = widgets.map((w) => (w.id === id ? { ...w, ...patch } : w));
    onChange('widgets', next);
  };

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Dashboard Customization"
        description="Configure default KPI cards, executive widgets, and auto-refresh cadence."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('dashboard') : undefined}
      />

      <SettingsCard title="General Layout">
        <SettingsRow
          label="Live metrics refresh interval (seconds)"
          description="Set 0 to disable automatic background polling."
        >
          <Input
            type="number"
            min={0}
            max={600}
            value={Number(values.refreshIntervalSec ?? 60)}
            onChange={(e) => onChange('refreshIntervalSec', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard title="Default KPI & Summary Widgets">
        {widgets.map((widget) => (
          <SettingsRow
            key={widget.id}
            label={widget.label}
            description={widget.description}
          >
            <div className="flex items-center justify-end gap-3">
              <div className="w-32">
                <SelectField
                  label=""
                  value={widget.defaultSpan}
                  disabled={disabled || !widget.enabled}
                  onValueChange={(v) =>
                    updateWidget(widget.id, { defaultSpan: v as '1' | '2' | '3' })
                  }
                  options={[
                    { value: '1', label: '1 column' },
                    { value: '2', label: '2 columns' },
                    { value: '3', label: 'Full width' },
                  ]}
                />
              </div>
              <ToggleSwitch
                checked={widget.enabled}
                disabled={disabled}
                onCheckedChange={(v) => updateWidget(widget.id, { enabled: v })}
                label={`Enable ${widget.label}`}
              />
            </div>
          </SettingsRow>
        ))}
      </SettingsCard>
    </div>
  );
}

export function AppearanceSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Appearance & Theme"
        description="Control workspace visual density, navigation defaults, and Light Executive branding."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('appearance') : undefined}
      />

      <SettingsCard title="Interface Preferences">
        <SettingsRow label="Color theme" description="NSBM Light Executive is the institutional standard.">
          <SelectField
            label=""
            value={String(values.themeMode ?? 'light_executive')}
            onValueChange={(v) => onChange('themeMode', v)}
            disabled={disabled}
            options={[
              { value: 'light_executive', label: 'Light Executive (#F5F7FA / #163B65)' },
              { value: 'high_contrast', label: 'High Contrast Light' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Table row density" description="Controls vertical padding in data tables.">
          <SelectField
            label=""
            value={String(values.tableDensity ?? 'comfortable')}
            onValueChange={(v) => onChange('tableDensity', v)}
            disabled={disabled}
            options={[
              { value: 'comfortable', label: 'Comfortable (Default)' },
              { value: 'compact', label: 'Compact (High density)' },
            ]}
          />
        </SettingsRow>
        <SettingsRow
          label="Show page breadcrumbs"
          description="Display hierarchical navigation path above page headers."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.showBreadcrumbs)}
              onCheckedChange={(v) => onChange('showBreadcrumbs', v)}
              disabled={disabled}
              label="Show breadcrumbs"
            />
          </div>
        </SettingsRow>
      </SettingsCard>

      <SettingsCard title="Active Palette Swatches">
        <div className="grid grid-cols-2 gap-3 py-4 sm:grid-cols-4">
          {[
            { name: 'Executive Navy', hex: '#163B65' },
            { name: 'Interactive Blue', hex: '#2563EB' },
            { name: 'Success Green', hex: '#16A36A' },
            { name: 'Surface Canvas', hex: '#F5F7FA' },
          ].map((swatch) => (
            <div
              key={swatch.hex}
              className="flex items-center gap-2.5 rounded-control border border-border p-2.5"
            >
              <span
                className="h-6 w-6 shrink-0 rounded border border-border-strong"
                style={{ backgroundColor: swatch.hex }}
              />
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-ink-primary">{swatch.name}</p>
                <p className="font-mono text-[11px] text-ink-secondary">{swatch.hex}</p>
              </div>
            </div>
          ))}
        </div>
      </SettingsCard>
    </div>
  );
}
