import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface ToastBannerProps {
  type: 'success' | 'error';
  message: string;
  onDismiss?: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ type, message, onDismiss }) => {
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-xs sm:text-sm leading-relaxed ${
        type === 'error'
          ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      }`}
    >
      <div className="flex items-start gap-2 min-w-0">
        {type === 'error' ? (
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <span className="break-words">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
