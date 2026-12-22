import React from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useAidem } from '../../context/AidemContext';

export function Toast() {
  const { toast, dismissToast } = useAidem();

  if (!toast || typeof document === 'undefined') return null;

  const icon =
    toast.variant === 'success' ? (
      <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
    ) : toast.variant === 'warning' ? (
      <AlertTriangle className="h-4 w-4 text-amber-500 dark:text-amber-400 shrink-0" />
    ) : toast.variant === 'error' ? (
      <AlertCircle className="h-4 w-4 text-rose-500 dark:text-rose-400 shrink-0" />
    ) : (
      <Info className="h-4 w-4 text-blue-500 dark:text-blue-400 shrink-0" />
    );

  return createPortal(
    <div className="fixed bottom-[132px] min-[752px]:bottom-28 left-4 right-4 min-[752px]:left-auto min-[752px]:right-6 z-[70] max-w-sm ml-auto pointer-events-none flex justify-end">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-900/12 dark:border-white/14 bg-white/96 dark:bg-[#171b24]/96 backdrop-blur-xl shadow-xl text-xs font-medium text-slate-800 dark:text-slate-100"
      >
        {icon}
        <span className="leading-snug">{toast.text}</span>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="ml-1 text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>,
    document.body
  );
}
