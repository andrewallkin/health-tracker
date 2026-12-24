import { useEffect } from "react";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onCancel();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Close dialog"
        disabled={loading}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm disabled:cursor-not-allowed"
        onClick={onCancel}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={message ? "confirm-dialog-message" : undefined}
        className="relative w-full max-w-sm rounded-xl border border-border-strong bg-surface-elevated p-5 shadow-2xl shadow-black/80"
      >
        <h3
          id="confirm-dialog-title"
          className="text-sm font-extrabold uppercase tracking-[0.12em] text-white"
        >
          {title}
        </h3>
        {message && (
          <p id="confirm-dialog-message" className="mt-2 text-sm leading-relaxed text-[#8e96a3]">
            {message}
          </p>
        )}
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="whoop-btn-secondary flex-1 py-2.5"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`flex-1 py-2.5 ${
              destructive
                ? "rounded-lg bg-whoop-red text-xs font-bold uppercase tracking-[0.12em] text-white transition hover:bg-[#ff2a4a] disabled:opacity-40"
                : "whoop-btn-primary"
            }`}
          >
            {loading ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
