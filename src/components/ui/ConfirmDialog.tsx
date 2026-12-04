import { useEffect } from 'react';
import { TextButton } from './TextButton';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  destructive = true,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, busy, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
    >
      <button
        type="button"
        aria-label="Fechar confirmação"
        disabled={busy}
        onClick={onCancel}
        className="absolute inset-0 bg-black/45"
      />

      <div className="relative z-10 w-full max-w-xs overflow-hidden rounded-[14px] bg-surface text-center">
        <div className="px-5 pt-5 pb-4">
          <h2
            id="confirm-dialog-title"
            className="text-[17px] font-medium text-ink"
          >
            {title}
          </h2>
          <p className="mt-2 text-[14px] font-normal leading-relaxed text-secondary">
            {description}
          </p>
        </div>

        <div aria-hidden="true" className="h-[0.5px] bg-hairline" />

        <div className="grid grid-cols-2">
          <TextButton
            variant="accent"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[48px] w-full border-r-[0.5px] border-hairline"
          >
            {cancelLabel}
          </TextButton>
          <TextButton
            variant={destructive ? 'destructive' : 'accent'}
            disabled={busy}
            onClick={onConfirm}
            className="min-h-[48px] w-full font-medium"
          >
            {busy ? 'Aguarde...' : confirmLabel}
          </TextButton>
        </div>
      </div>
    </div>
  );
}
