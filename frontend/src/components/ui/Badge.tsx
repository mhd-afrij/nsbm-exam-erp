import * as React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type BadgeVariant =
  | 'approved'
  | 'review'
  | 'rejected'
  | 'submitted'
  | 'verified'
  | 'neutral';

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  approved:
    'border-status-approved-border bg-status-approved-bg text-status-approved-text dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
  review:
    'border-status-review-border bg-status-review-bg text-status-review-text dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
  rejected:
    'border-status-rejected-border bg-status-rejected-bg text-status-rejected-text dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-300',
  submitted:
    'border-status-submitted-border bg-status-submitted-bg text-status-submitted dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300',
  verified:
    'border-status-verified-border bg-status-verified-bg text-status-verified dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200',
  neutral:
    'border-border bg-surface text-ink-secondary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const VARIANT_ICONS: Record<BadgeVariant, React.ReactNode> = {
  approved: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  review: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  rejected: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  submitted: <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  verified: <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  neutral: <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  icon?: React.ReactNode;
}

export function Badge({
  variant = 'neutral',
  icon,
  children,
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-4',
        VARIANT_STYLES[variant],
        className,
      )}
      {...props}
    >
      {icon ?? VARIANT_ICONS[variant]}
      <span>{children}</span>
    </span>
  );
}

const STATUS_MAP: Record<string, { variant: BadgeVariant; label: string }> = {
  active: { variant: 'approved', label: 'Active' },
  approved: { variant: 'approved', label: 'Approved' },
  published: { variant: 'approved', label: 'Published' },
  completed: { variant: 'approved', label: 'Completed' },
  enrolled: { variant: 'submitted', label: 'Enrolled' },
  submitted: { variant: 'submitted', label: 'Submitted' },
  verified: { variant: 'verified', label: 'Verified' },
  pending: { variant: 'review', label: 'Pending' },
  review: { variant: 'review', label: 'Under review' },
  draft: { variant: 'neutral', label: 'Draft' },
  suspended: { variant: 'review', label: 'Suspended' },
  locked: { variant: 'rejected', label: 'Locked' },
  disabled: { variant: 'neutral', label: 'Disabled' },
  rejected: { variant: 'rejected', label: 'Rejected' },
  withdrawn: { variant: 'neutral', label: 'Withdrawn' },
  graduated: { variant: 'verified', label: 'Graduated' },
  dropped: { variant: 'neutral', label: 'Dropped' },
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  const mapped = STATUS_MAP[key] ?? {
    variant: 'neutral' as BadgeVariant,
    label: status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' '),
  };
  return <Badge variant={mapped.variant}>{mapped.label}</Badge>;
}
