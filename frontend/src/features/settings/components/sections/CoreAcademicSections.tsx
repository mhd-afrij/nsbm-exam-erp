import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
  SettingsTextarea,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export interface CategorySectionProps {
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  disabled?: boolean;
  onOpenHistory?: (key: string) => void;
}

export function GeneralSection({ values, onChange, disabled, onOpenHistory }: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="General"
        description="Platform locale, timezone, date formatting, and maintenance mode."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('general') : undefined}
      />
      <SettingsCard title="Regional & Platform Defaults">
        <SettingsRow label="Platform display name" description="Shown in browser titles and system emails.">
          <Input
            value={String(values.platformName ?? '')}
            onChange={(e) => onChange('platformName', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Default locale" description="Language and regional formatting.">
          <SelectField
            label=""
            value={String(values.defaultLocale ?? 'en-GB')}
            onValueChange={(v) => onChange('defaultLocale', v)}
            disabled={disabled}
            options={[
              { value: 'en-GB', label: 'English (UK)' },
              { value: 'en-US', label: 'English (US)' },
              { value: 'si-LK', label: 'Sinhala (Sri Lanka)' },
              { value: 'ta-LK', label: 'Tamil (Sri Lanka)' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Timezone" description="Applied to exam schedules and audit timestamps.">
          <SelectField
            label=""
            value={String(values.timezone ?? 'Asia/Colombo')}
            onValueChange={(v) => onChange('timezone', v)}
            disabled={disabled}
            options={[
              { value: 'Asia/Colombo', label: 'Asia/Colombo (UTC+05:30)' },
              { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
              { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Date display format" description="Used across transcripts and timetables.">
          <SelectField
            label=""
            value={String(values.dateFormat ?? 'DD MMM YYYY')}
            onValueChange={(v) => onChange('dateFormat', v)}
            disabled={disabled}
            options={[
              { value: 'DD MMM YYYY', label: '25 Oct 2026 (DD MMM YYYY)' },
              { value: 'YYYY-MM-DD', label: '2026-10-25 (ISO 8601)' },
              { value: 'DD/MM/YYYY', label: '25/10/2026 (DD/MM/YYYY)' },
            ]}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard className="mt-4" title="Maintenance Window">
        <SettingsRow
          label="Enable maintenance mode"
          description="Restricts portal access to Super Admins and displays a maintenance notice."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.maintenanceMode)}
              onCheckedChange={(v) => onChange('maintenanceMode', v)}
              disabled={disabled}
              label="Enable maintenance mode"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Maintenance banner message" description="Displayed to signed-in users.">
          <SettingsTextarea
            rows={2}
            value={String(values.maintenanceBanner ?? '')}
            onChange={(e) => onChange('maintenanceBanner', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}

export function UniversityProfileSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="University Profile"
        description="Official institution identity used on transcripts, hall cards, and senate reports."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('university_profile') : undefined}
      />
      <SettingsCard title="Institutional Identity">
        <SettingsRow label="Institution name" description="Full legal university name.">
          <Input
            value={String(values.institutionName ?? '')}
            onChange={(e) => onChange('institutionName', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Short code" description="Prefix used in exam codes and document IDs.">
          <Input
            value={String(values.shortCode ?? '')}
            onChange={(e) => onChange('shortCode', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="UGC registration number" description="University Grants Commission identifier.">
          <Input
            value={String(values.ugcRegistrationNo ?? '')}
            onChange={(e) => onChange('ugcRegistrationNo', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Campus address" description="Printed on official transcripts.">
          <SettingsTextarea
            rows={2}
            value={String(values.address ?? '')}
            onChange={(e) => onChange('address', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard className="mt-4" title="Registrar & Support Contact">
        <SettingsRow label="Registrar office title">
          <Input
            value={String(values.registrarName ?? '')}
            onChange={(e) => onChange('registrarName', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Registrar email">
          <Input
            type="email"
            value={String(values.registrarEmail ?? '')}
            onChange={(e) => onChange('registrarEmail', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Support telephone">
          <Input
            value={String(values.supportPhone ?? '')}
            onChange={(e) => onChange('supportPhone', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}

export function AcademicSection({ values, onChange, disabled, onOpenHistory }: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="Academic"
        description="Academic year cycle, semester cadence, credit limits, and attendance eligibility."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('academic') : undefined}
      />
      <SettingsCard title="Academic Calendar & Credits">
        <SettingsRow label="Current academic year" description="Active intake & enrollment cycle.">
          <Input
            value={String(values.currentAcademicYear ?? '')}
            onChange={(e) => onChange('currentAcademicYear', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Semester structure" description="Term cadence per academic year.">
          <SelectField
            label=""
            value={String(values.semesterStructure ?? 'two_semesters')}
            onValueChange={(v) => onChange('semesterStructure', v)}
            disabled={disabled}
            options={[
              { value: 'two_semesters', label: 'Two Semesters (Standard)' },
              { value: 'three_trimesters', label: 'Three Trimesters' },
              { value: 'four_quarters', label: 'Four Quarters' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Minimum attendance (%)" description="Required to sit for final examinations.">
          <Input
            type="number"
            min={0}
            max={100}
            value={Number(values.minAttendancePercent ?? 80)}
            onChange={(e) => onChange('minAttendancePercent', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Max credits per semester" description="Upper credit cap without Dean override.">
          <Input
            type="number"
            min={1}
            max={40}
            value={Number(values.maxCreditsPerSemester ?? 24)}
            onChange={(e) => onChange('maxCreditsPerSemester', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Academic probation GPA" description="Students below this GPA are flagged for review.">
          <Input
            type="number"
            step="0.1"
            min={0}
            max={4}
            value={Number(values.probationGpaThreshold ?? 2.0)}
            onChange={(e) => onChange('probationGpaThreshold', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Allow carry-forward credits"
          description="Permit students to carry failed modules into the next academic level."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.allowCarryForwardCredits)}
              onCheckedChange={(v) => onChange('allowCarryForwardCredits', v)}
              disabled={disabled}
              label="Allow carry-forward credits"
            />
          </div>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}

export function ExaminationSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="Examination"
        description="Hall admission rules, paper moderation lead times, and invigilation defaults."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('examination') : undefined}
      />
      <SettingsCard title="Exam Conduct & Moderation">
        <SettingsRow
          label="Require hall admission card"
          description="Students must present a verified QR hall card to enter exam venues."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.requireHallAdmissionCard)}
              onCheckedChange={(v) => onChange('requireHallAdmissionCard', v)}
              disabled={disabled}
              label="Require hall admission card"
            />
          </div>
        </SettingsRow>
        <SettingsRow
          label="Paper moderation lead days"
          description="Minimum days before exam date that question papers must be finalized."
        >
          <Input
            type="number"
            min={1}
            max={90}
            value={Number(values.paperModerationLeadDays ?? 21)}
            onChange={(e) => onChange('paperModerationLeadDays', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Late entry grace period (minutes)"
          description="Maximum minutes after exam start a candidate may be admitted."
        >
          <Input
            type="number"
            min={0}
            max={60}
            value={Number(values.lateEntryGraceMinutes ?? 30)}
            onChange={(e) => onChange('lateEntryGraceMinutes', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Maximum repeat attempts"
          description="Number of repeat sittings permitted per module."
        >
          <Input
            type="number"
            min={1}
            max={10}
            value={Number(values.maxRepeatAttempts ?? 3)}
            onChange={(e) => onChange('maxRepeatAttempts', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Auto-assign invigilators"
          description="Automatically balance invigilator roster across scheduled halls."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.autoAssignInvigilators)}
              onCheckedChange={(v) => onChange('autoAssignInvigilators', v)}
              disabled={disabled}
              label="Auto-assign invigilators"
            />
          </div>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}

export function ResultsSection({ values, onChange, disabled, onOpenHistory }: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="Results"
        description="Publication gates, appeal windows, and financial clearance holds."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('results') : undefined}
      />
      <SettingsCard title="Publication & Appeals">
        <SettingsRow
          label="Require Senate / Head of Exams sign-off"
          description="Block student portal publication until final approval is recorded."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.requireSenateApproval)}
              onCheckedChange={(v) => onChange('requireSenateApproval', v)}
              disabled={disabled}
              label="Require Senate approval"
            />
          </div>
        </SettingsRow>
        <SettingsRow
          label="Appeal submission window (days)"
          description="Days after result publication during which students may file a re-scrutiny appeal."
        >
          <Input
            type="number"
            min={1}
            max={60}
            value={Number(values.appealWindowDays ?? 14)}
            onChange={(e) => onChange('appealWindowDays', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow
          label="Withhold results on finance hold"
          description="Hide grades on the student portal when tuition or exam fees are overdue."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.withholdOnFinanceHold)}
              onCheckedChange={(v) => onChange('withholdOnFinanceHold', v)}
              disabled={disabled}
              label="Withhold results on finance hold"
            />
          </div>
        </SettingsRow>
        <SettingsRow
          label="Notify students on publish"
          description="Send automated email and in-app alerts when results go live."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.autoNotifyStudentsOnPublish)}
              onCheckedChange={(v) => onChange('autoNotifyStudentsOnPublish', v)}
              disabled={disabled}
              label="Notify students on publish"
            />
          </div>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}
