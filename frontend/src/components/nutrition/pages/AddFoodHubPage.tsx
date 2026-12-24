import type { ReactNode } from "react";
import { PageShell } from "../../layout/PageShell";

type AddFoodOption = "saved-meals" | "quick-log" | "describe-photo";

interface AddFoodHubPageProps {
  hasApiKey: boolean;
  onBack: () => void;
  onOpenSettings: () => void;
  onSelect: (option: AddFoodOption) => void;
}

const options: {
  id: AddFoodOption;
  title: string;
  description: string;
  icon: ReactNode;
  accent: string;
  available: boolean;
}[] = [
  {
    id: "saved-meals",
    title: "Library",
    description: "Browse saved meals and foods, then log or edit.",
    icon: <BookmarkIcon />,
    accent: "border-whoop-teal/35 bg-whoop-teal/10 text-whoop-teal",
    available: true,
  },
  {
    id: "quick-log",
    title: "Quick log",
    description: "Log a one-off item with calories and macros.",
    icon: <PenIcon />,
    accent: "border-whoop-blue/35 bg-whoop-blue/10 text-whoop-blue",
    available: true,
  },
  {
    id: "describe-photo",
    title: "AI estimate",
    description: "Describe your meal or add a photo for macro estimation.",
    icon: <SparklesIcon />,
    accent: "border-whoop-green/35 bg-whoop-green/10 text-whoop-green",
    available: true,
  },
];

export function AddFoodHubPage({
  hasApiKey,
  onBack,
  onOpenSettings,
  onSelect,
}: AddFoodHubPageProps) {
  return (
    <PageShell title="Add food" subtitle="Choose a logging workflow" onBack={onBack} wide>
      <div className="space-y-4">
        {!hasApiKey && (
          <div className="rounded-xl border border-whoop-yellow/35 bg-whoop-yellow/10 px-4 py-3 text-sm text-whoop-yellow">
            <p>Add an OpenRouter API key in Settings to use AI estimates.</p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="mt-2 text-xs font-bold uppercase tracking-[0.12em] underline underline-offset-4 transition hover:text-white"
            >
              Add key in Settings
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {options.map((option) => {
            const aiOption = option.id === "describe-photo";
            const disabled = aiOption && !hasApiKey;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => !disabled && onSelect(option.id)}
                disabled={disabled}
                className={`whoop-card group flex flex-col justify-between p-5 text-left transition ${
                  !disabled
                    ? "hover:border-whoop-teal/50 hover:bg-[#151a21] active:scale-[0.99]"
                    : "cursor-not-allowed opacity-50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${option.accent}`}
                  >
                    {option.icon}
                  </div>
                  {disabled ? (
                    <span className="rounded border border-border-strong bg-surface-raised px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
                      Needs key
                    </span>
                  ) : (
                    <span className="text-[#58606e] transition group-hover:translate-x-0.5 group-hover:text-whoop-teal">
                      <ChevronIcon />
                    </span>
                  )}
                </div>

                <div className="mt-5">
                  <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-white">
                    {option.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#8e96a3]">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </PageShell>
  );
}

function BookmarkIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z" />
    </svg>
  );
}

function PenIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function SparklesIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4M22 5h-4M4 17v2M5 18H3" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
