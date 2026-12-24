import { useState } from "react";
import { scaleMacros } from "../../../lib/aggregates";
import { addToDayLabel } from "../../../lib/logLabels";
import type { LogMealPayload } from "../../../lib/logEntry";
import { findSavedMeal, formatMealIngredientList } from "../../../lib/savedMeal";
import type { MealSlot, SavedMeal } from "../../../types/nutrition";
import { MinusIcon, PlusIcon } from "../../shared/Icons";
import { MacroChips } from "../dashboard/MacroChips";
import { MealPhotoView } from "../shared/MealPhotoView";
import { PageShell } from "../../layout/PageShell";

interface LogMealPageProps {
  meals: SavedMeal[];
  mealId: string;
  logDate: string;
  isEditing?: boolean;
  initialSlot?: MealSlot;
  initialServings?: number;
  onBack: () => void;
  onConfirm: (payload: LogMealPayload) => void | Promise<void>;
}

const slots: { value: MealSlot; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

function defaultSlot(): MealSlot {
  const hour = new Date().getHours();
  if (hour < 11) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 18) return "snack";
  return "dinner";
}

export function LogMealPage({
  meals,
  mealId,
  logDate,
  isEditing = false,
  initialSlot,
  initialServings,
  onBack,
  onConfirm,
}: LogMealPageProps) {
  const meal = findSavedMeal(meals, mealId);
  const [slot, setSlot] = useState<MealSlot>(initialSlot ?? defaultSlot());
  const [servings, setServings] = useState(initialServings ?? 1);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!meal) {
    return (
      <PageShell title="Meal not found" onBack={onBack}>
        <p className="text-sm text-[#8e96a3]">This saved meal could not be loaded.</p>
      </PageShell>
    );
  }

  const scaled = scaleMacros(meal, servings);

  const handleConfirm = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onConfirm({ slot, servings });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageShell
      title={isEditing ? "Edit meal" : "Log meal"}
      subtitle={meal.name}
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleConfirm}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[712px] py-3.5 shadow-xl shadow-black/70"
          >
            {isSaving ? "Saving…" : isEditing ? "Save changes" : addToDayLabel(logDate)}
          </button>
        </div>
      }
    >
      <div className="space-y-5 pb-28">
        {error && (
          <p className="rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-4 py-3 text-sm text-[#ff7085]">
            {error}
          </p>
        )}

        {meal.imageUrl && <MealPhotoView src={meal.imageUrl} alt={meal.name} />}

        {meal.description && (
          <p className="text-sm leading-relaxed text-[#8e96a3]">{meal.description}</p>
        )}

        {meal.kind === "composed" && meal.items.length > 0 && (
          <section className="whoop-card p-5">
            <h2 className="whoop-eyebrow mb-3">Ingredients</h2>
            <ul className="divide-y divide-border">
              {meal.items.map((item) => (
                <li
                  key={item.foodId}
                  className="flex items-center justify-between py-2 text-sm text-[#d5dae2]"
                >
                  <span>{item.foodName}</span>
                  <span className="tabular-nums text-[#8e96a3]">
                    ×{item.quantity} · {Math.round(item.calories * servings)} kcal
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-[#6b7380]">{formatMealIngredientList(meal.items)}</p>
          </section>
        )}

        <section className="whoop-card p-5">
          <h2 className="whoop-eyebrow mb-3">Nutrition preview</h2>
          <MacroChips macros={scaled} size="md" />
        </section>

        <section className="whoop-card p-5">
          <h2 className="whoop-eyebrow mb-3">Meal slot</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {slots.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setSlot(value)}
                className={`rounded-lg border py-2.5 text-xs font-bold uppercase tracking-[0.12em] transition ${
                  slot === value
                    ? "border-whoop-teal bg-whoop-teal/15 text-whoop-teal"
                    : "border-border bg-surface-raised text-[#8e96a3] hover:border-border-strong hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="whoop-card p-5">
          <h2 className="whoop-eyebrow mb-3">Servings</h2>
          <div className="flex items-center justify-between rounded-lg border border-border bg-surface-raised px-4 py-3.5">
            <button
              type="button"
              onClick={() => setServings((s) => Math.max(0.5, +(s - 0.5).toFixed(1)))}
              disabled={servings <= 0.5}
              aria-label="Decrease servings"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-surface-elevated text-white transition hover:border-whoop-teal disabled:opacity-30"
            >
              <MinusIcon size={18} />
            </button>
            <div className="text-center">
              <span className="whoop-metric text-4xl font-extrabold leading-none text-white">
                ×{servings}
              </span>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
                Servings
              </p>
            </div>
            <button
              type="button"
              onClick={() => setServings((s) => +(s + 0.5).toFixed(1))}
              aria-label="Increase servings"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-surface-elevated text-white transition hover:border-whoop-teal"
            >
              <PlusIcon size={18} />
            </button>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
