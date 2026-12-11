import React, { useEffect } from 'react';
import { Check, X } from 'lucide-react';

export interface PickerOption<T extends string | number> {
  value: T;
  label: string;
  description?: string;
}

interface CustomSelectSheetProps<T extends string | number> {
  open: boolean;
  title: string;
  cancelLabel: string;
  options: PickerOption<T>[];
  selectedValue: T;
  onSelect: (value: T) => void;
  onClose: () => void;
  pushLayer: (id: string, onClose: () => void) => void;
  popLayer: (id: string) => void;
  layerId: string;
}

export function CustomSelectSheet<T extends string | number>({
  open,
  title,
  cancelLabel,
  options,
  selectedValue,
  onSelect,
  onClose,
  pushLayer,
  popLayer,
  layerId,
}: CustomSelectSheetProps<T>) {
  useEffect(() => {
    if (open) {
      pushLayer(layerId, onClose);
      return () => popLayer(layerId);
    }
  }, [open, layerId, pushLayer, popLayer, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4"
      style={{ backgroundColor: 'var(--overlay-scrim)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl p-5 safe-bottom shadow-2xl border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-main)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-base font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={cancelLabel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors"
            style={{ backgroundColor: 'var(--bg-subcard)', color: 'var(--text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {options.map((option) => {
            const isSelected = option.value === selectedValue;
            return (
              <button
                key={String(option.value)}
                type="button"
                onClick={() => {
                  onSelect(option.value);
                  onClose();
                }}
                className="min-h-[48px] w-full flex items-center justify-between px-4 py-3 rounded-xl border text-start transition-colors"
                style={{
                  backgroundColor: isSelected ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                  borderColor: isSelected ? 'var(--accent-strong)' : 'var(--border-subtle)',
                  color: isSelected ? '#FFFFFF' : 'var(--text-main)',
                }}
              >
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">{option.label}</span>
                  {option.description && (
                    <span
                      className="text-xs mt-0.5"
                      style={{ color: isSelected ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)' }}
                    >
                      {option.description}
                    </span>
                  )}
                </div>
                {isSelected && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface CustomConfirmModalProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  pushLayer: (id: string, onClose: () => void) => void;
  popLayer: (id: string) => void;
  layerId: string;
}

export const CustomConfirmModal: React.FC<CustomConfirmModalProps> = ({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  destructive = true,
  onConfirm,
  onClose,
  pushLayer,
  popLayer,
  layerId,
}) => {
  useEffect(() => {
    if (open) {
      pushLayer(layerId, onClose);
      return () => popLayer(layerId);
    }
  }, [open, layerId, pushLayer, popLayer, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--overlay-scrim)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-5 shadow-2xl border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-main)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-base font-bold mb-2">{title}</h3>
        <p className="text-sm leading-relaxed mb-5" style={{ color: 'var(--text-muted)' }}>
          {body}
        </p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors"
            style={{
              backgroundColor: 'var(--bg-subcard)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-main)',
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: destructive ? '#DC2626' : 'var(--brand-primary)',
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
