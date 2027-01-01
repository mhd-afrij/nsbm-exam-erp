'use client';

import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, 'id'>) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  dismiss: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { ...item, id }]);
      // Success & info auto-dismiss after 4 seconds; errors stay until dismissed.
      if (item.type !== 'error') {
        setTimeout(() => {
          dismiss(id);
        }, 4000);
      }
    },
    [dismiss],
  );

  const success = React.useCallback(
    (title: string, description?: string) => toast({ type: 'success', title, description }),
    [toast],
  );
  const error = React.useCallback(
    (title: string, description?: string) => toast({ type: 'error', title, description }),
    [toast],
  );
  const info = React.useCallback(
    (title: string, description?: string) => toast({ type: 'info', title, description }),
    [toast],
  );

  const value = React.useMemo(
    () => ({ toast, success, error, info, dismiss }),
    [toast, success, error, info, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-card border bg-card p-3.5 shadow-md',
              t.type === 'success' && 'border-status-approved-border',
              t.type === 'error' && 'border-status-rejected-border',
              t.type === 'info' && 'border-status-submitted-border',
            )}
          >
            {t.type === 'success' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-approved" aria-hidden="true" />
            )}
            {t.type === 'error' && (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-rejected" aria-hidden="true" />
            )}
            {t.type === 'info' && (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-status-submitted" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ink-primary">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-[12px] text-ink-secondary">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded-control p-1 text-ink-secondary hover:bg-surface hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
