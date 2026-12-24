import { useEffect, type ReactNode } from "react";

export interface HealthDetailRow {
  icon: ReactNode;
  label: string;
  value: string;
  accent?: string;
}

interface HealthDetailModalProps {
  icon: ReactNode;
  title: string;
  accent: string;
  rows: HealthDetailRow[];
  onClose: () => void;
}

export function HealthDetailModal({
  icon,
  title,
  accent,
  rows,
  onClose,
}: HealthDetailModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="health-detail-title"
        className="relative w-full max-w-md overflow-hidden rounded-xl border border-border-strong bg-surface-elevated shadow-2xl shadow-black/80"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-[#151a21] px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-lg border border-border-strong bg-surface-raised ${accent}`}
            >
              {icon}
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b7380]">
                Biometric Breakdown
              </p>
              <h3
                id="health-detail-title"
                className="text-sm font-extrabold uppercase tracking-[0.12em] text-white"
              >
                {title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-raised text-lg leading-none text-[#8e96a3] transition hover:border-border-strong hover:text-white"
          >
            ×
          </button>
        </div>

        <dl className="divide-y divide-border p-2">
          {rows.map((row) => {
            const rowAccent = row.accent ?? accent;
            return (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 px-3 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/[0.06] bg-surface-raised ${rowAccent}`}
                  >
                    {row.icon}
                  </span>
                  <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#b4bcc8]">
                    {row.label}
                  </dt>
                </div>
                <dd className={`whoop-metric text-xl font-bold ${rowAccent}`}>{row.value}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    </div>
  );
}
