import type { ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "../shared/Icons";

interface DateNavProps {
  label: string;
  sublabel?: string;
  onPrev: () => void;
  onNext: () => void;
  onJumpToday?: () => void;
  showToday?: boolean;
  disableNext?: boolean;
  trailing?: ReactNode;
}

export function DateNav({
  label,
  sublabel,
  onPrev,
  onNext,
  onJumpToday,
  showToday,
  disableNext = false,
  trailing,
}: DateNavProps) {
  return (
    <header className="mb-5 lg:mb-6">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated px-3 py-2.5 sm:px-4">
        <NavButton onClick={onPrev} ariaLabel="Previous">
          <ChevronLeftIcon size={18} />
        </NavButton>

        <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center sm:flex-row sm:gap-3">
          <h1 className="truncate text-sm font-extrabold uppercase tracking-[0.12em] text-white sm:text-base">
            {label}
          </h1>
          {sublabel && (
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8e96a3]">
              {sublabel}
            </p>
          )}
          {showToday && onJumpToday && (
            <button
              type="button"
              onClick={onJumpToday}
              className="mt-1.5 rounded-md border border-whoop-teal/40 bg-whoop-teal/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-whoop-teal transition hover:bg-whoop-teal/20 sm:mt-0"
            >
              Today
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {trailing}
          <NavButton onClick={onNext} ariaLabel="Next" disabled={disableNext}>
            <ChevronRightIcon size={18} />
          </NavButton>
        </div>
      </div>
    </header>
  );
}

function NavButton({
  onClick,
  ariaLabel,
  disabled = false,
  children,
}: {
  onClick: () => void;
  ariaLabel: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-raised text-[#a0a8b4] transition hover:border-border-strong hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-border disabled:hover:text-[#a0a8b4]"
    >
      {children}
    </button>
  );
}
