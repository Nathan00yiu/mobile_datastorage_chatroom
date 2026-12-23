import { AlertTriangle, X } from 'lucide-react';
import { useEffect } from 'react';
import { useAnimatedDismiss } from '@/utils/useAnimatedDismiss';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  isDestructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { isDismissing, dismiss } = useAnimatedDismiss(onCancel);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismiss]);

  return (
    <div
      className={`vault-modal-backdrop vault-chrome fixed inset-0 z-[70] flex items-center justify-center p-4 ${
        isDismissing ? 'vault-modal-backdrop-exit' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={dismiss}
    >
      <div
        className={`vault-modal-panel w-full max-w-sm rounded-2xl border p-5 ${
          isDismissing ? 'vault-modal-panel-exit' : ''
        }`}
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
          color: 'var(--vault-text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-5 w-5"
              style={{ color: isDestructive ? '#f87171' : 'var(--vault-accent)' }}
            />
            <h3 id="confirm-dialog-title" className="text-base font-semibold">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close confirmation"
            className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-5 text-sm leading-relaxed" style={{ color: 'var(--vault-text-muted)' }}>
          {message}
        </p>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={dismiss}
            className="vault-interactive min-h-11 rounded-lg border px-4 text-xs font-medium hover:bg-white/5"
            style={{
              borderColor: 'var(--vault-border)',
              color: 'var(--vault-text-primary)',
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="vault-interactive min-h-11 rounded-lg px-4 text-xs font-semibold text-white"
            style={{
              backgroundColor: isDestructive ? '#dc2626' : 'var(--vault-accent)',
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
