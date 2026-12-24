import { useState } from "react";
import { scaleMacros } from "../../../lib/aggregates";
import { addToDayLabel } from "../../../lib/logLabels";
import type { LogFoodPayload } from "../../../lib/logEntry";
import { defaultMealSlot } from "../../../lib/quickLog";
import { findSavedFood } from "../../../lib/savedFood";
import type { MealSlot, SavedFood } from "../../../types/nutrition";
import { MinusIcon, PlusIcon } from "../../shared/Icons";
import { MacroChips } from "../dashboard/MacroChips";
import { MealPhotoView } from "../shared/MealPhotoView";
import { PageShell } from "../../layout/PageShell";

interface LogFoodPageProps {
  foods: SavedFood[];
  foodId: string;
  logDate: string;
  onBack: () => void;
  onConfirm: (payload: LogFoodPayload) => void | Promise<void>;
}

const slots: { value: MealSlot; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

export function LogFoodPage({
  foods,
  foodId,
  logDate,
  onBack,
  onConfirm,
}: LogFoodPageProps) {
  const food = findSavedFood(foods, foodId);
  const [slot, setSlot] = useState<MealSlot>(defaultMealSlot());
  const [portions, setPortions] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!food) {
    return (
      <PageShell title="Food not found" onBack={onBack}>
        <p className="text-sm text-[#8e96a3]">This saved food could not be loaded.</p>
      </PageShell>
    );
  }

  const scaled = scaleMacros(food, portions);

  const handleConfirm = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onConfirm({ slot, portions });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageShell
      title="Log food"
      subtitle={food.name}
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleConfirm}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[712px] py-3.5 shadow-xl shadow-black/70"
          >
            {isSaving ? "Saving…" : addToDayLabel(logDate)}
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

        {food.imageUrl && <MealPhotoView src={food.imageUrl} alt={food.name} />}

        {food.description && (
          <p className="text-sm leading-relaxed text-[#8e96a3]">{food.description}</p>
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
          <h2 className="whoop-eyebrow mb-3">Portions</h2>
          <div className="flex items-center justify-between rounded-lg border border-border bg-surface-raised px-4 py-3.5">
            <button
              type="button"
              onClick={() => setPortions((p) => Math.max(0.5, +(p - 0.5).toFixed(1)))}
              disabled={portions <= 0.5}
              aria-label="Decrease portions"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border-strong bg-surface-elevated text-white transition hover:border-whoop-teal disabled:opacity-30"
            >
              <MinusIcon size={18} />
            </button>
            <div className="text-center">
              <span className="whoop-metric text-4xl font-extrabold leading-none text-white">
                ×{portions}
              </span>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
                Portions
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPortions((p) => +(p + 0.5).toFixed(1))}
              aria-label="Increase portions"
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
