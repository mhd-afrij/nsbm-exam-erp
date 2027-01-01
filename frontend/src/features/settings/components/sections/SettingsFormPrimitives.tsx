import * as React from 'react';
import { Check, Copy, Eye, EyeOff, History, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export interface SettingsSectionHeaderProps {
  title: string;
  description: string;
  highImpact?: boolean;
  onOpenHistory?: () => void;
  actions?: React.ReactNode;
}

export function SettingsSectionHeader({
  title,
  description,
  highImpact,
  onOpenHistory,
  actions,
}: SettingsSectionHeaderProps) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[18px] font-semibold leading-[1.3] text-ink-primary">{title}</h2>
          {highImpact && (
            <Badge variant="review" icon={<ShieldAlert className="h-3 w-3" aria-hidden="true" />}>
              High-impact policy
            </Badge>
          )}
        </div>
        <p className="text-[13px] text-ink-secondary">{description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onOpenHistory && (
          <Button variant="outline" size="sm" onClick={onOpenHistory}>
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>History</span>
          </Button>
        )}
        {actions}
      </div>
    </div>
  );
}

export interface SettingsCardProps {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
}

export function SettingsCard({ title, description, children, className, footer }: SettingsCardProps) {
  return (
    <div className={cn('rounded-card border border-border bg-card shadow-card', className)}>
      {(title || description) && (
        <div className="border-b border-border px-5 py-3.5">
          {title && <h3 className="text-[14px] font-semibold text-ink-primary">{title}</h3>}
          {description && <p className="mt-0.5 text-[12px] text-ink-secondary">{description}</p>}
        </div>
      )}
      <div className="divide-y divide-border px-5">{children}</div>
      {footer && (
        <div className="flex items-center justify-end gap-2 border-t border-border bg-surface/50 px-5 py-3">
          {footer}
        </div>
      )}
    </div>
  );
}

export interface SettingsRowProps {
  label: string;
  description?: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}

export function SettingsRow({ label, description, htmlFor, children, className }: SettingsRowProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6',
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <label htmlFor={htmlFor} className="block text-[13px] font-medium text-ink-primary">
          {label}
        </label>
        {description && <p className="text-[12px] text-ink-secondary">{description}</p>}
      </div>
      <div className="w-full shrink-0 sm:w-72">{children}</div>
    </div>
  );
}

export interface ToggleSwitchProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}

export function ToggleSwitch({
  id,
  checked,
  onCheckedChange,
  disabled,
  label,
}: ToggleSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-brand-blue' : 'bg-border-strong',
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  );
}

export interface MaskedSecretInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function MaskedSecretInput({
  id,
  value,
  onChange,
  disabled,
  placeholder,
}: MaskedSecretInputProps) {
  const [revealed, setRevealed] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    if (!value || typeof navigator === 'undefined') return;
    void navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex items-center gap-1.5">
      <div className="relative flex-1">
        <input
          id={id}
          type={revealed ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={placeholder}
          className={cn(
            'flex h-9 w-full rounded-control border border-border-strong bg-card pl-3 pr-9 font-mono text-[13px] text-ink-primary placeholder:text-ink-muted',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
            'disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-muted',
          )}
        />
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          aria-label={revealed ? 'Hide secret' : 'Reveal secret'}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-secondary hover:text-ink-primary"
        >
          {revealed ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
      <Button
        variant="outline"
        size="icon"
        onClick={handleCopy}
        aria-label="Copy secret"
        title="Copy value"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-status-approved" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}

export interface SettingsTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export const SettingsTextarea = React.forwardRef<HTMLTextAreaElement, SettingsTextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-control border border-border-strong bg-card px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-muted',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-muted',
        className,
      )}
      {...props}
    />
  ),
);
SettingsTextarea.displayName = 'SettingsTextarea';

export const SettingsField = SettingsRow;
export const SettingsSwitch = ToggleSwitch;

export interface SettingsSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options?: Array<{ value: string; label: string }>;
}

export const SettingsSelect = React.forwardRef<HTMLSelectElement, SettingsSelectProps>(
  ({ className, options, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex h-9 w-full rounded-control border border-border-strong bg-card px-3 text-[13px] text-ink-primary',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-muted',
        className,
      )}
      {...props}
    >
      {options
        ? options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))
        : children}
    </select>
  ),
);
SettingsSelect.displayName = 'SettingsSelect';

export interface SettingsEmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function SettingsEmptyState({ title, description, action }: SettingsEmptyStateProps) {
  return (
    <div className="rounded-card border border-dashed border-border-strong bg-surface/50 px-6 py-10 text-center">
      <p className="text-[14px] font-medium text-ink-primary">{title}</p>
      {description && <p className="mt-1 text-[12px] text-ink-secondary">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export interface SettingsPermissionGuardProps {
  canManage: boolean;
  children: React.ReactNode;
  bannerTitle?: string;
}

export function SettingsPermissionGuard({
  canManage,
  children,
  bannerTitle = 'Read-only view: you need Settings Management permission to modify these controls.',
}: SettingsPermissionGuardProps) {
  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="flex items-center gap-2 rounded-control border border-status-review-border bg-status-review-bg px-3.5 py-2 text-[12px] text-status-review">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{bannerTitle}</span>
        </div>
      )}
      {children}
    </div>
  );
}
