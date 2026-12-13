import { useEffect } from 'react';
import { Button } from './Button';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isConfirming?: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isConfirming = false,
  errorMessage = null,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isConfirming) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isConfirming, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 px-gutter-md"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="max-w-md w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md"
      >
        <div className="flex flex-col gap-gutter-xs">
          <h2
            id="confirm-dialog-title"
            className="font-headline text-headline-sm text-light-on-surface"
          >
            {title}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="px-gutter-md py-2.5 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs">
          <Button variant="outline" size="md" disabled={isConfirming} onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant="accent" size="md" disabled={isConfirming} onClick={onConfirm}>
            {isConfirming ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
