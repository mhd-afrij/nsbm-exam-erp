import * as React from 'react';
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { MFA_REQUIRED_ROLES } from '@nsbm/shared';
import { formatDateTime } from '@/lib/utils';
import { Badge, StatusBadge } from '@/components/ui/Badge';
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
import { settingsService } from '../../services/settings.service';
import type { ActiveSession, LoginHistoryEntry } from '../../types/settings.types';
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionHeader,
  ToggleSwitch,
} from './SettingsFormPrimitives';

export interface SecuritySectionProps {
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  disabled?: boolean;
  onOpenHistory?: (key: string) => void;
}

export function SecuritySection({
  values,
  onChange,
  disabled,
  onOpenHistory,
}: SecuritySectionProps) {
  const toast = useToast();
  const [sessions, setSessions] = React.useState<ActiveSession[]>([]);
  const [loginHistory, setLoginHistory] = React.useState<LoginHistoryEntry[]>([]);
  const [loadingTelemetry, setLoadingTelemetry] = React.useState(true);
  const [revokingId, setRevokingId] = React.useState<string | null>(null);

  const loadSecurityTelemetry = React.useCallback(async () => {
    setLoadingTelemetry(true);
    try {
      const [sessRes, histRes] = await Promise.allSettled([
        settingsService.listSessions(),
        settingsService.listLoginHistory(),
      ]);
      if (sessRes.status === 'fulfilled') setSessions(sessRes.value);
      if (histRes.status === 'fulfilled') setLoginHistory(histRes.value);
    } finally {
      setLoadingTelemetry(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSecurityTelemetry();
  }, [loadSecurityTelemetry]);

  const handleRevoke = async (sessionId: string) => {
    setRevokingId(sessionId);
    try {
      await settingsService.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      toast.success('Session revoked', 'The device has been signed out immediately.');
    } catch {
      toast.error('Revoke failed', 'Unable to terminate this session.');
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <SettingsSectionHeader
        title="Security & Authentication"
        description="Password complexity, mandatory MFA enforcement, session timeouts, and active session control."
        highImpact
        onOpenHistory={onOpenHistory ? () => onOpenHistory('security') : undefined}
      />

      <SettingsCard title="Password & Lockout Policy">
        <SettingsRow label="Minimum password length" description="Recommended 12+ characters.">
          <Input
            type="number"
            min={8}
            max={64}
            value={Number(values.minPasswordLength ?? 12)}
            onChange={(e) => onChange('minPasswordLength', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Require special character" description="Must contain at least one symbol.">
          <div className="flex justify-end">
            <ToggleSwitch
              checked={Boolean(values.requireSpecialChar)}
              onCheckedChange={(v) => onChange('requireSpecialChar', v)}
              disabled={disabled}
              label="Require special character"
            />
          </div>
        </SettingsRow>
        <SettingsRow label="Password rotation (days)" description="0 disables forced expiry.">
          <Input
            type="number"
            min={0}
            max={365}
            value={Number(values.passwordExpiryDays ?? 90)}
            onChange={(e) => onChange('passwordExpiryDays', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Account lockout threshold" description="Failed attempts before temporary lock.">
          <Input
            type="number"
            min={3}
            max={20}
            value={Number(values.lockoutThreshold ?? 5)}
            onChange={(e) => onChange('lockoutThreshold', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>

      <SettingsCard title="Multi-Factor Authentication & Sessions">
        <SettingsRow
          label="MFA enforcement policy"
          description={`Mandatory by default for: ${MFA_REQUIRED_ROLES.join(', ').replace(/_/g, ' ')}.`}
        >
          <SelectField
            label=""
            value={String(values.mfaPolicy ?? 'required_privileged')}
            onValueChange={(v) => onChange('mfaPolicy', v)}
            disabled={disabled}
            options={[
              { value: 'required_all', label: 'Required for all staff' },
              { value: 'required_privileged', label: 'Required for privileged roles' },
              { value: 'optional', label: 'Optional (user opt-in)' },
            ]}
          />
        </SettingsRow>
        <SettingsRow label="Idle session timeout (minutes)" description="Automatic sign-out after inactivity.">
          <Input
            type="number"
            min={5}
            max={480}
            value={Number(values.sessionTimeoutMinutes ?? 30)}
            onChange={(e) => onChange('sessionTimeoutMinutes', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
        <SettingsRow label="Max concurrent sessions" description="Active devices allowed per user.">
          <Input
            type="number"
            min={1}
            max={10}
            value={Number(values.maxConcurrentSessions ?? 3)}
            onChange={(e) => onChange('maxConcurrentSessions', Number(e.target.value))}
            disabled={disabled}
          />
        </SettingsRow>
      </SettingsCard>

      {/* Active Sessions */}
      <SettingsCard
        title="Active Sessions"
        description="Live authenticated sessions across the ERP. Revoke unrecognized devices immediately."
      >
        <div className="py-4">
          <div className="mb-3 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => void loadSecurityTelemetry()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh sessions</span>
            </Button>
          </div>
          <div className="overflow-x-auto rounded-control border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-surface">
                  <TableHead>User / Device</TableHead>
                  <TableHead>IP address</TableHead>
                  <TableHead>Last active</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingTelemetry ? (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <div className="h-5 w-1/2 animate-pulse rounded bg-surface" />
                    </TableCell>
                  </TableRow>
                ) : sessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-ink-secondary">
                      No active sessions reported.
                    </TableCell>
                  </TableRow>
                ) : (
                  sessions.map((sess) => (
                    <TableRow key={sess.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="font-medium text-ink-primary">
                              {sess.userName ?? sess.userEmail ?? 'Authenticated session'}
                              {sess.isCurrent && (
                                <Badge variant="approved" className="ml-2">
                                  Current
                                </Badge>
                              )}
                            </p>
                            <p className="max-w-xs truncate text-[11px] text-ink-secondary">
                              {sess.userAgent}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-[12px] text-ink-secondary">
                        {sess.ipAddress}
                      </TableCell>
                      <TableCell className="tabular-nums text-ink-secondary">
                        {formatDateTime(sess.lastActiveAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={disabled || sess.isCurrent}
                          isLoading={revokingId === sess.id}
                          onClick={() => void handleRevoke(sess.id)}
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Revoke</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </SettingsCard>

      {/* Login History */}
      <SettingsCard
        title="Recent Login History"
        description="Authentication attempts recorded by the identity service."
      >
        <div className="py-4">
          <div className="overflow-x-auto rounded-control border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-surface">
                  <TableHead>Account</TableHead>
                  <TableHead>Outcome</TableHead>
                  <TableHead>IP address</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingTelemetry ? (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <div className="h-5 w-1/2 animate-pulse rounded bg-surface" />
                    </TableCell>
                  </TableRow>
                ) : loginHistory.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-ink-secondary">
                      No recent login events recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  loginHistory.slice(0, 15).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-ink-primary">{item.email}</TableCell>
                      <TableCell>
                        <StatusBadge status={item.status === 'success' ? 'approved' : item.status === 'failed' ? 'rejected' : 'review'} />
                      </TableCell>
                      <TableCell className="font-mono text-[12px] text-ink-secondary">
                        {item.ipAddress}
                      </TableCell>
                      <TableCell className="tabular-nums text-ink-secondary">
                        {formatDateTime(item.timestamp)}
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
