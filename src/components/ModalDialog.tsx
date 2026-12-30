import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  closeLabel?: string;
  lightDismiss?: boolean;
  maxWidthClass?: string;
  children: ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  closeLabel = 'Close dialog',
  lightDismiss = true,
  maxWidthClass = 'max-w-lg',
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (open) onClose();
    };

    const handleCancel = (e: Event) => {
      e.preventDefault();
      if (lightDismiss) onClose();
    };

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = lightDismiss && isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (lightDismiss && pressedOutsideRef.current && isOutside(e)) onClose();
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [open, onClose, lightDismiss]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`w-[calc(100vw-1rem)] ${maxWidthClass} rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl sm:w-full`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-brand-primary px-4 py-3.5 text-white sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h1 id={titleId} className="text-base font-bold leading-snug sm:text-lg">
            {title}
          </h1>
          {subtitle && <p className="mt-0.5 text-xs text-slate-200/85">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="touch-target inline-flex shrink-0 items-center justify-center rounded-lg p-1.5 text-slate-200 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[calc(100dvh-7.5rem)] overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
        {children}
      </div>
    </dialog>
  );
}
