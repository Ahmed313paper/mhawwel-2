import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'info' | 'error';
}

interface ToastBarProps {
  toast: ToastMessage | null;
}

export const ToastBar: React.FC<ToastBarProps> = ({ toast }) => {
  if (!toast) return null;

  const tone = toast.tone || 'success';
  const Icon =
    tone === 'error' ? AlertCircle : tone === 'info' ? Info : CheckCircle2;
  const iconColor =
    tone === 'error'
      ? 'var(--danger)'
      : tone === 'info'
        ? 'var(--accent-strong)'
        : 'var(--success)';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] pointer-events-none"
    >
      <div
        className="flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-xl text-sm font-medium"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-main)',
        }}
      >
        <Icon className="w-4 h-4 shrink-0" style={{ color: iconColor }} />
        <span className="truncate">{toast.text}</span>
      </div>
    </div>
  );
};
