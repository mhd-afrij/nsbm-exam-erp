import { Input } from '@/components/ui/Input';
import { SelectField } from '@/components/ui/Select';
import type { CategorySectionProps } from './CoreAcademicSections';
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export function DocumentsSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="Documents & Transcripts"
        description="PDF transcript watermarks, QR verification links, and official registrar seals."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('documents') : undefined}
      />
      <SettingsCard title="Transcript & Certificate Defaults">
        <SettingsRow
          label="Enable QR code verification"
          description="Embeds a cryptographic verification QR on issued transcripts."
        >
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.enableQrVerification)}
              onCheckedChange={(v) => onChange('enableQrVerification', v)}
              disabled={disabled}
              label="Enable QR verification"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Watermark text" description="Subtle diagonal watermark on draft/official PDFs.">
          <Input
            value={String(values.watermarkText ?? '')}
            onChange={(e) => onChange('watermarkText', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Include digital registrar signature">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.includeRegistrarSignature)}
              onCheckedChange={(v) => onChange('includeRegistrarSignature', v)}
              disabled={disabled}
              label="Include registrar signature"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Default paper size">
          <SelectField
            label=""
            value={String(values.paperSize ?? 'A4')}
            onValueChange={(v) => onChange('paperSize', v)}
            disabled={disabled}
            options={[
              { value: 'A4', label: 'A4 (210 × 297 mm)' },
              { value: 'LETTER', label: 'US Letter' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Verification portal URL">
          <Input
            value={String(values.verifyBaseUrl ?? '')}
            onChange={(e) => onChange('verifyBaseUrl', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}

export function StorageSection({ values, onChange, disabled, onOpenHistory }: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="Storage"
        description="Object storage bucket for exam papers, mark sheets, and generated transcripts."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('storage') : undefined}
      />
      <SettingsCard title="Object Storage & Encryption">
        <SettingsRow label="Storage provider">
          <SelectField
            label=""
            value={String(values.provider ?? 's3')}
            onValueChange={(v) => onChange('provider', v)}
            disabled={disabled}
            options={[
              { value: 's3', label: 'Amazon S3' },
              { value: 'minio', label: 'MinIO (On-Premise)' },
              { value: 'azure_blob', label: 'Azure Blob Storage' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Bucket / Container name">
          <Input
            value={String(values.bucketName ?? '')}
            onChange={(e) => onChange('bucketName', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Region">
          <Input
            value={String(values.region ?? '')}
            onChange={(e) => onChange('region', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Maximum upload size (MB)" description="Applies to question papers and evidence.">
          <Input
            type="number"
            min={1}
            max={250}
            value={Number(values.maxUploadMb ?? 25)}
            onChange={(e) => onChange('maxUploadMb', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Encrypt files at rest (AES-256)">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.encryptAtRest)}
              onCheckedChange={(v) => onChange('encryptAtRest', v)}
              disabled={disabled}
              label="Encrypt at rest"
            />
          </div>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}

export function IntegrationsSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="API & Integrations"
        description="LMS synchronization, outbound event webhooks, and API rate limiting."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('integrations') : undefined}
      />
      <SettingsCard title="Learning Management System (LMS)">
        <SettingsRow label="Enable LMS roster sync" description="Sync enrolled students and modules.">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.lmsSyncEnabled)}
              onCheckedChange={(v) => onChange('lmsSyncEnabled', v)}
              disabled={disabled}
              label="Enable LMS sync"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="LMS platform">
          <SelectField
            label=""
            value={String(values.lmsProvider ?? 'moodle')}
            onValueChange={(v) => onChange('lmsProvider', v)}
            disabled={disabled}
            options={[
              { value: 'moodle', label: 'Moodle' },
              { value: 'canvas', label: 'Canvas LMS' },
              { value: 'blackboard', label: 'Blackboard' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="LMS base URL">
          <Input
            value={String(values.lmsBaseUrl ?? '')}
            onChange={(e) => onChange('lmsBaseUrl', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard className="mt-4" title="Webhooks & Rate Limits">
        <SettingsRow label="Outbound event webhook URL">
          <Input
            value={String(values.webhookEndpoint ?? '')}
            onChange={(e) => onChange('webhookEndpoint', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="API rate limit (requests / min)">
          <Input
            type="number"
            min={10}
            max={5000}
            value={Number(values.apiRateLimitPerMin ?? 120)}
            onChange={(e) => onChange('apiRateLimitPerMin', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}
