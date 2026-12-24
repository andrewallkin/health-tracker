import type { LogEntry } from "../../../types/nutrition";
import { MealPhotoView } from "../shared/MealPhotoView";
import { MacroChips } from "./MacroChips";

interface MealCardProps {
  entry: LogEntry;
  onDelete: () => void;
  onEdit?: () => void;
}

export function MealCard({ entry, onDelete, onEdit }: MealCardProps) {
  return (
    <article className="rounded-lg border border-white/[0.06] bg-surface-raised px-4 py-3.5 transition hover:border-border-strong">
      <div className="flex items-start gap-3">
        {entry.imageUrl && (
          <MealPhotoView src={entry.imageUrl} alt={entry.name} size="thumbnail" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-white">{entry.name}</h3>
                {entry.servings !== 1 && (
                  <span className="shrink-0 rounded border border-border-strong bg-surface-elevated px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#8e96a3]">
                    ×{entry.servings}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.1em] tabular-nums text-[#6b7380]">
                {entry.time}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={onEdit}
                disabled={!onEdit}
                aria-label={`Edit ${entry.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#6b7380] transition hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
              >
                <PencilIcon />
              </button>
              <button
                type="button"
                onClick={onDelete}
                aria-label={`Delete ${entry.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#6b7380] transition hover:bg-whoop-red/15 hover:text-[#ff4d67]"
              >
                <TrashIcon />
              </button>
            </div>
          </div>

          <div className="mt-3">
            <MacroChips
              macros={{
                calories: entry.calories,
                protein: entry.protein,
                carbs: entry.carbs,
                fat: entry.fat,
              }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function PencilIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
    </svg>
  );
}
