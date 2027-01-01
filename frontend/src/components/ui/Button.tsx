import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--faculty-primary,#2563EB)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--faculty-primary,#163B65)] text-white hover:bg-[var(--faculty-dark,#0F2947)]',
        secondary:
          'bg-[var(--faculty-light,#DBEAFE)] text-[var(--faculty-dark,#0F2947)] hover:opacity-90 dark:bg-[var(--faculty-primary,#163B65)]/25 dark:text-slate-100 dark:hover:bg-[var(--faculty-primary,#163B65)]/35',
        outline:
          'border border-border-strong bg-card text-ink-primary hover:bg-surface dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
        ghost:
          'text-ink-secondary hover:bg-surface hover:text-ink-primary dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
        danger: 'bg-status-rejected-solid text-white hover:bg-status-rejected-hover',
      },
      size: {
        sm: 'h-8 px-3 text-[13px]',
        md: 'h-9 px-4 text-[14px] min-h-[44px] md:min-h-[36px]',
        lg: 'h-11 px-5 text-[14px]',
        icon: 'h-9 w-9 min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px]',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
  loadingText?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading = false, loadingText, children, disabled, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isLoading && loadingText ? loadingText : children}
      </button>
    );
  },
);
Button.displayName = 'Button';
