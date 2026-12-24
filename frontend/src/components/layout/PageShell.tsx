import type { ReactNode } from "react";
import { BackIcon } from "../shared/Icons";

interface PageShellProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  wide?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

export function PageShell({
  title,
  subtitle,
  onBack,
  wide = false,
  children,
  footer,
}: PageShellProps) {
  return (
    <div className={wide ? "flow-shell-wide" : "flow-shell"}>
      <header className="mb-6 flex items-center gap-3.5 border-b border-border pb-4">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-[#8e96a3] transition hover:border-border-strong hover:text-white"
          >
            <BackIcon size={18} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold uppercase tracking-[0.1em] text-white sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs font-medium text-[#8e96a3] sm:text-sm">
              {subtitle}
            </p>
          )}
        </div>
      </header>
      {children}
      {footer}
    </div>
  );
}
