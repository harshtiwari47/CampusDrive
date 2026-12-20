import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
  closing?: boolean;
}

interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}

interface FeedbackContextValue {
  notify: (message: string, variant?: ToastVariant) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const TOAST_DURATION_MS = 4500;
const TOAST_EXIT_MS = 180;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<{
    options: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const timersRef = useRef<Map<number, { timeout: number; remaining: number; startedAt: number }>>(
    new Map()
  );
  const pausedRef = useRef(false);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const dismissToast = useCallback((id: number) => {
    const entry = timersRef.current.get(id);
    if (entry) {
      window.clearTimeout(entry.timeout);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, closing: true } : t)));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_EXIT_MS);
  }, []);

  const scheduleToast = useCallback(
    (id: number, duration: number) => {
      const existing = timersRef.current.get(id);
      if (existing) window.clearTimeout(existing.timeout);
      const timeout = window.setTimeout(() => dismissToast(id), Math.max(0, duration));
      timersRef.current.set(id, { timeout, remaining: duration, startedAt: Date.now() });
    },
    [dismissToast]
  );

  const pauseAll = useCallback(() => {
    if (pausedRef.current) return;
    pausedRef.current = true;
    const now = Date.now();
    timersRef.current.forEach((entry, id) => {
      window.clearTimeout(entry.timeout);
      const elapsed = now - entry.startedAt;
      timersRef.current.set(id, {
        ...entry,
        remaining: Math.max(400, entry.remaining - elapsed),
      });
    });
  }, []);

  const resumeAll = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    timersRef.current.forEach((entry, id) => {
      scheduleToast(id, entry.remaining);
    });
  }, [scheduleToast]);

  // Pause auto-dismiss when the tab is hidden so users never miss a message
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) pauseAll();
      else resumeAll();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      timersRef.current.forEach((entry) => window.clearTimeout(entry.timeout));
      timersRef.current.clear();
    };
  }, [pauseAll, resumeAll]);

  const notify = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-3), { id, variant, message }]);
      if (!pausedRef.current && !document.hidden) {
        scheduleToast(id, TOAST_DURATION_MS);
      } else {
        timersRef.current.set(id, {
          timeout: 0,
          remaining: TOAST_DURATION_MS,
          startedAt: Date.now(),
        });
      }
    },
    [scheduleToast]
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setPendingConfirm({ options, resolve });
    });
  }, []);

  const handleConfirmClose = useCallback((result: boolean) => {
    setPendingConfirm((current) => {
      if (current) current.resolve(result);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!pendingConfirm) return;
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleConfirmClose(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingConfirm, handleConfirmClose]);

  return (
    <FeedbackContext.Provider value={{ notify, confirm }}>
      {children}

      <div
        role="status"
        aria-live="polite"
        onMouseEnter={pauseAll}
        onMouseLeave={resumeAll}
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm shadow-md ${
              t.closing ? 'animate-toast-out' : 'animate-toast-in'
            } ${
              t.variant === 'success'
                ? 'border-orange-200 bg-white text-stone-900 dark:border-orange-900/60 dark:bg-stone-900 dark:text-stone-100'
                : t.variant === 'error'
                  ? 'border-rose-200 bg-white text-stone-900 dark:border-rose-900/60 dark:bg-stone-900 dark:text-stone-100'
                  : 'border-stone-200 bg-white text-stone-900 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100'
            }`}
          >
            {t.variant === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
            ) : t.variant === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-0.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {pendingConfirm && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          onClick={() => handleConfirmClose(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-desc"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
          >
            <h3
              id="confirm-dialog-title"
              className="ts-title text-base text-stone-900 dark:text-stone-100"
            >
              {pendingConfirm.options.title}
            </h3>
            <p
              id="confirm-dialog-desc"
              className="mt-2 text-sm text-stone-600 dark:text-stone-400"
            >
              {pendingConfirm.options.description}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                ref={cancelBtnRef}
                type="button"
                onClick={() => handleConfirmClose(false)}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmClose(true)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors ${
                  pendingConfirm.options.destructive !== false
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-stone-900 hover:bg-orange-600 dark:bg-orange-600 dark:hover:bg-orange-500'
                }`}
              >
                {pendingConfirm.options.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider');
  return ctx;
}
