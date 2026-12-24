import type { SavedFood } from "../../../types/nutrition";
import { MacroChips } from "../dashboard/MacroChips";

interface SavedFoodCardProps {
  food: SavedFood;
  onSelect: (foodId: string) => void;
  onEdit: (foodId: string) => void;
}

export function SavedFoodCard({ food, onSelect, onEdit }: SavedFoodCardProps) {
  return (
    <div className="whoop-card flex w-full items-stretch overflow-hidden transition hover:border-border-strong">
      <button
        type="button"
        onClick={() => onSelect(food.id)}
        className="min-w-0 flex-1 text-left transition hover:bg-surface-raised/60 active:scale-[0.99]"
      >
        <div className="flex gap-3 p-3.5">
          <FoodThumbnail name={food.name} imageUrl={food.imageUrl} />
          <div className="min-w-0 flex-1 py-0.5">
            <h3 className="truncate text-sm font-bold text-white">{food.name}</h3>
            {food.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#8e96a3]">
                {food.description}
              </p>
            )}
            <div className="mt-2.5">
              <MacroChips
                macros={{
                  calories: food.calories,
                  protein: food.protein,
                  carbs: food.carbs,
                  fat: food.fat,
                }}
              />
            </div>
          </div>
          <div className="flex shrink-0 items-center self-center text-[#58606e]">
            <ChevronIcon />
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={() => onEdit(food.id)}
        aria-label={`Edit ${food.name}`}
        className="flex shrink-0 items-center self-stretch border-l border-border px-3.5 text-[#6b7380] transition hover:bg-surface-raised hover:text-white"
      >
        <EditIcon />
      </button>
    </div>
  );
}

function FoodThumbnail({ name, imageUrl }: { name: string; imageUrl?: string }) {
  if (!imageUrl) {
    return null;
  }

  return (
    <img
      src={imageUrl}
      alt={name}
      className="h-20 w-20 shrink-0 rounded-lg border border-border object-cover"
    />
  );
}

function ChevronIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}
