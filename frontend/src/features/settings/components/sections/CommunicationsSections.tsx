import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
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
import { settingsService } from '../../services/settings.service';
import type { NotificationDeliveryLog } from '../../types/settings.types';
import type { CategorySectionProps } from './CoreAcademicSections';
import {
  MaskedSecretInput,
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export function NotificationsSection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: CategorySectionProps) {
  const [logs, setLogs] = React.useState<NotificationDeliveryLog[]>([]);
  const [loadingLogs, setLoadingLogs] = React.useState(true);

  const loadLogs = React.useCallback(async () => {
    setLoadingLogs(true);
    try {
      const list = await settingsService.listDeliveryLogs();
      setLogs(list);
    } catch {
      setLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  React.useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Notifications"
        description="Configure delivery channels, event subject templates, and inspect outbound delivery logs."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('notifications') : undefined}
      />

      <SettingsCard title="Delivery Channels">
        <SettingsRow label="Email notifications" description="Send transactional exam & result emails.">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.enableEmail)}
              onCheckedChange={(v) => onChange('enableEmail', v)}
              disabled={disabled}
              label="Email notifications"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="SMS gateway alerts" description="High-priority timetable or hall change alerts.">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.enableSms)}
              onCheckedChange={(v) => onChange('enableSms', v)}
              disabled={disabled}
              label="SMS notifications"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="In-app notification bell" description="Real-time alerts inside the ERP header.">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.enableInApp)}
              onCheckedChange={(v) => onChange('enableInApp', v)}
              disabled={disabled}
              label="In-app notifications"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Dispatch cadence" description="Immediate or batched digest.">
          <SelectField
            label=""
            value={String(values.digestFrequency ?? 'immediate')}
            onValueChange={(v) => onChange('digestFrequency', v)}
            disabled={disabled}
            options={[
              { value: 'immediate', label: 'Immediate (real-time)' },
              { value: 'hourly', label: 'Hourly digest' },
              { value: 'daily', label: 'Daily summary' },
            ]}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard title="Subject Templates">
        <SettingsRow label="Result publication subject">
          <Input
            value={String(values.resultPublishSubject ?? '')}
            onChange={(e) => onChange('resultPublishSubject', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Grade appeal update subject">
          <Input
            value={String(values.appealUpdateSubject ?? '')}
            onChange={(e) => onChange('appealUpdateSubject', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard
        title="Notification Delivery Logs"
        description="Recent outbound notification attempts and statuses."
      >
        <div className="py-4">
          <div className="mb-3 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => void loadLogs()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh logs</span>
            </Button>
          </div>
          <div className="overflow-x-auto rounded-control border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-surface">
                  <TableHead>Recipient</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent at</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingLogs ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <div className="h-5 w-1/2 animate-pulse rounded bg-surface" />
                    </TableCell>
                  </TableRow>
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center text-ink-secondary">
                      No delivery logs recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.slice(0, 15).map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-medium text-ink-primary">{log.recipient}</TableCell>
                      <TableCell className="uppercase text-[11px] text-ink-secondary">
                        {log.channel}
                      </TableCell>
                      <TableCell className="text-ink-secondary">{log.template}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={
                            log.status === 'delivered'
                              ? 'approved'
                              : log.status === 'failed' || log.status === 'bounced'
                                ? 'rejected'
                                : 'pending'
                          }
                        />
                      </TableCell>
                      <TableCell className="tabular-nums text-ink-secondary">
                        {formatDateTime(log.sentAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}

export function EmailSection({ values, onChange, disabled, onOpenHistory }: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="Email & SMTP Relay"
        description="Outbound mail server configuration and masked SMTP credentials."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('email') : undefined}
      />
      <SettingsCard title="SMTP Server Configuration">
        <SettingsRow label="SMTP host" description="Mail relay hostname.">
          <Input
            value={String(values.smtpHost ?? '')}
            onChange={(e) => onChange('smtpHost', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="SMTP port" description="Typically 587 (STARTTLS) or 465 (SSL).">
          <Input
            type="number"
            value={Number(values.smtpPort ?? 587)}
            onChange={(e) => onChange('smtpPort', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Encryption">
          <SelectField
            label=""
            value={String(values.smtpEncryption ?? 'starttls')}
            onValueChange={(v) => onChange('smtpEncryption', v)}
            disabled={disabled}
            options={[
              { value: 'starttls', label: 'STARTTLS (Recommended)' },
              { value: 'tls', label: 'SSL / TLS' },
              { value: 'none', label: 'None (Internal relay only)' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="SMTP username">
          <Input
            value={String(values.smtpUsername ?? '')}
            onChange={(e) => onChange('smtpUsername', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="SMTP password" description="Stored encrypted; reveal or copy when rotating.">
          <MaskedSecretInput
            value={String(values.smtpPassword ?? '')}
            onChange={(v) => onChange('smtpPassword', v)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Sender display name">
          <Input
            value={String(values.fromName ?? '')}
            onChange={(e) => onChange('fromName', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Sender email address">
          <Input
            type="email"
            value={String(values.fromEmail ?? '')}
            onChange={(e) => onChange('fromEmail', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}

export function PaymentSection({ values, onChange, disabled, onOpenHistory }: CategorySectionProps) {
  return (
    <div>
      <SettingsSectionHeader
        title="Payment Gateway"
        description="Exam repeat fees, appeal processing fees, and masked merchant credentials."
        onOpenHistory={onOpenHistory ? () => onOpenHistory('payment') : undefined}
      />
      <SettingsCard title="Gateway Provider & Keys">
        <SettingsRow label="Payment provider">
          <SelectField
            label=""
            value={String(values.provider ?? 'payhere')}
            onValueChange={(v) => onChange('provider', v)}
            disabled={disabled}
            options={[
              { value: 'payhere', label: 'PayHere (Sri Lanka LKR)' },
              { value: 'stripe', label: 'Stripe' },
              { value: 'bank_transfer', label: 'Manual Bank Slip Verification' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Sandbox / Test mode" description="Route transactions to gateway sandbox.">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.sandboxMode)}
              onCheckedChange={(v) => onChange('sandboxMode', v)}
              disabled={disabled}
              label="Sandbox mode"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Merchant ID">
          <Input
            value={String(values.merchantId ?? '')}
            onChange={(e) => onChange('merchantId', e.target.value)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="API secret key" description="Masked merchant secret.">
          <MaskedSecretInput
            value={String(values.apiKey ?? '')}
            onChange={(v) => onChange('apiKey', v)}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Webhook signing secret">
          <MaskedSecretInput
            value={String(values.webhookSecret ?? '')}
            onChange={(v) => onChange('webhookSecret', v)}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard className="mt-4" title="Standard Examination Fees">
        <SettingsRow label="Repeat exam fee (LKR)">
          <Input
            type="number"
            min={0}
            value={Number(values.repeatExamFee ?? 2500)}
            onChange={(e) => onChange('repeatExamFee', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Grade appeal fee (LKR)">
          <Input
            type="number"
            min={0}
            value={Number(values.appealFee ?? 1500)}
            onChange={(e) => onChange('appealFee', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}
