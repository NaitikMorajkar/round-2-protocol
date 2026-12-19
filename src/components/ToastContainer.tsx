import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[1200] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'error'
            ? AlertCircle
            : toast.variant === 'info'
              ? Info
              : CheckCircle2;
        const iconColor =
          toast.variant === 'error'
            ? 'text-red-500'
            : toast.variant === 'info'
              ? 'text-[#525B65] dark:text-[#98A2AE]'
              : 'text-emerald-600 dark:text-emerald-400';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl glass-panel p-4 shadow-xl shadow-black/15 animate-enter"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#101418] dark:text-[#F3F5F7] leading-snug">
                {toast.title}
              </p>
              {toast.description && (
                <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#707A85] hover:text-[#101418] dark:text-[#98A2AE] dark:hover:text-white p-0.5 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
