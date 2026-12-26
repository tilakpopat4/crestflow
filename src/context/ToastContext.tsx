import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/**
 * Provides lightweight, accessible non-blocking toast notifications aligned with Section 9 tokens.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => {
      const duplicate = prev.find((t) => t.message === message && t.tone === tone);
      if (duplicate) {
        const oldTimer = timersRef.current.get(duplicate.id);
        if (oldTimer !== undefined) {
          window.clearTimeout(oldTimer);
          timersRef.current.delete(duplicate.id);
        }
      }
      const deduped = prev.filter((t) => !(t.message === message && t.tone === tone));
      return [...deduped.slice(-3), { id, message, tone }];
    });
    if (typeof window !== 'undefined') {
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
      timersRef.current.set(id, timer);
    }
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((toast) => {
          const isError = toast.tone === 'error';
          const icon =
            toast.tone === 'success' ? (
              <CheckCircle2 size={16} strokeWidth={1.5} className="shrink-0" />
            ) : toast.tone === 'warning' || isError ? (
              <AlertCircle size={16} strokeWidth={1.5} className="shrink-0" />
            ) : (
              <Info size={16} strokeWidth={1.5} className="shrink-0" />
            );

          return (
            <div
              key={toast.id}
              role="status"
              className={
                isError
                  ? 'pointer-events-auto flex items-start gap-2.5 rounded-lg bg-badge-overdue-bg text-badge-overdue-fg px-4 py-3 text-[15px] font-bold'
                  : 'pointer-events-auto flex items-start gap-2.5 rounded-lg bg-badge-paid-bg text-badge-paid-fg border border-border-default px-4 py-3 text-sm font-medium'
              }
            >
              <span className="mt-0.5">{icon}</span>
              <span className="flex-1 leading-relaxed">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="bg-transparent border-0 p-1 cursor-pointer text-current"
              >
                <X size={14} strokeWidth={1.5} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Hook for displaying non-blocking toast messages anywhere inside ToastProvider.
 */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
      dismissToast: () => {},
    };
  }
  return ctx;
}
