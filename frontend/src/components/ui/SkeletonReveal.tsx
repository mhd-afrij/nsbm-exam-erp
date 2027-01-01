import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonRevealProps {
  /** Whether the underlying data is currently loading. */
  loading: boolean;
  /** Placeholder geometry matching the resolved content layout. */
  skeleton: React.ReactNode;
  /** Live content revealed when loading completes. */
  children: React.ReactNode;
  /** Optional class applied to the outer `.t-skel` grid container. */
  className?: string;
  /** Accessible label announced while busy. */
  ariaLabel?: string;
  /** Keep pulsing until data resolves (defaults to true for live requests). */
  infinitePulse?: boolean;
}

/**
 * React wrapper for the transitions.dev "Skeleton loader and reveal" pattern.
 *
 * Stacks the skeleton placeholder and live content in the same CSS grid cell
 * so the cross-fade + cross-blur reveal occurs with zero layout shift.
 */
export function SkeletonReveal({
  loading,
  skeleton,
  children,
  className,
  ariaLabel = 'Loading content',
  infinitePulse = true,
}: SkeletonRevealProps) {
  const [revealed, setRevealed] = React.useState(!loading);
  const [resetting, setResetting] = React.useState(false);
  const [mountSkeleton, setMountSkeleton] = React.useState(loading);
  const prevLoadingRef = React.useRef(loading);

  React.useEffect(() => {
    const wasLoading = prevLoadingRef.current;
    prevLoadingRef.current = loading;

    if (loading && !wasLoading) {
      // Snap back to loading state without reverse animation
      setResetting(true);
      setMountSkeleton(true);
      setRevealed(false);
      const raf = requestAnimationFrame(() => {
        setResetting(false);
      });
      return () => cancelAnimationFrame(raf);
    }

    if (!loading && wasLoading) {
      setMountSkeleton(true);
      const raf = requestAnimationFrame(() => {
        setRevealed(true);
      });
      const timer = window.setTimeout(() => {
        setMountSkeleton(false);
      }, 450);
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(timer);
      };
    }

    if (!loading && !wasLoading && mountSkeleton) {
      const timer = window.setTimeout(() => {
        setMountSkeleton(false);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [loading, mountSkeleton]);

  const pulseStyle = infinitePulse
    ? ({ '--pulse-count': 'infinite' } as React.CSSProperties)
    : undefined;

  return (
    <div
      className={cn(
        't-skel',
        revealed && 'is-revealed',
        resetting && 'is-resetting',
        className,
      )}
      data-state={loading ? 'loading' : 'ready'}
      aria-busy={loading}
      aria-label={loading ? ariaLabel : undefined}
      style={pulseStyle}
    >
      {mountSkeleton && (
        <div
          className={cn('t-skel-skeleton', loading && 'is-pulsing')}
          aria-hidden={!loading}
        >
          {skeleton}
        </div>
      )}
      <div className="t-skel-content" aria-hidden={loading}>
        {children}
      </div>
    </div>
  );
}

export interface SkeletonBlockProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Enable standalone infinite pulse when used outside `.t-skel-skeleton`. */
  pulse?: boolean;
}

/** Neutral surface placeholder block aligned to ERP light/dark tokens. */
export function SkeletonBlock({ className, pulse = false, ...props }: SkeletonBlockProps) {
  return (
    <div
      className={cn('t-skel-bar', pulse && 't-skel-inline-pulse', className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export interface SkeletonLineProps extends SkeletonBlockProps {
  width?: 'full' | '3/4' | '2/3' | '1/2' | '1/3' | '1/4';
}

const WIDTH_CLASS: Record<NonNullable<SkeletonLineProps['width']>, string> = {
  full: 'w-full',
  '3/4': 'w-3/4',
  '2/3': 'w-2/3',
  '1/2': 'w-1/2',
  '1/3': 'w-1/3',
  '1/4': 'w-1/4',
};

/** Single-line text placeholder bar. */
export function SkeletonLine({
  width = 'full',
  className,
  ...props
}: SkeletonLineProps) {
  return (
    <SkeletonBlock
      className={cn('h-3.5', WIDTH_CLASS[width], className)}
      {...props}
    />
  );
}
