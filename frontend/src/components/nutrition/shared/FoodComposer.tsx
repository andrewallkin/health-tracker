import { useMemo, useState } from "react";

import type { FoodComponentSelection } from "../../../lib/composeFoods";
import { sumFoodComponents } from "../../../lib/composeFoods";
import type { SavedFood } from "../../../types/nutrition";
import { MacroChips } from "../dashboard/MacroChips";

interface FoodComposerProps {
  savedFoods: SavedFood[];
  components: FoodComponentSelection[];
  onChange: (components: FoodComponentSelection[]) => void;
  onManageFoods?: () => void;
}

export function FoodComposer({
  savedFoods,
  components,
  onChange,
  onManageFoods,
}: FoodComposerProps) {
  const [query, setQuery] = useState("");

  const totals = useMemo(
    () => sumFoodComponents(savedFoods, components),
    [savedFoods, components],
  );

  const availableFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return savedFoods.filter((food) => {
      if (!q) return true;
      return (
        food.name.toLowerCase().includes(q) ||
        food.description?.toLowerCase().includes(q)
      );
    });
  }, [savedFoods, query]);

  const componentFoods = useMemo(() => {
    const byId = new Map(savedFoods.map((food) => [food.id, food]));
    return components
      .map((component) => ({
        component,
        food: byId.get(component.foodId),
      }))
      .filter((row) => row.food !== undefined) as {
      component: FoodComponentSelection;
      food: SavedFood;
    }[];
  }, [components, savedFoods]);

  const addFood = (foodId: string) => {
    if (components.some((c) => c.foodId === foodId)) return;
    onChange([...components, { foodId, quantity: 1 }]);
  };

  const updateQuantity = (foodId: string, quantity: number) => {
    onChange(
      components.map((component) =>
        component.foodId === foodId ? { ...component, quantity } : component,
      ),
    );
  };

  const removeFood = (foodId: string) => {
    onChange(components.filter((component) => component.foodId !== foodId));
  };

  if (savedFoods.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border-strong bg-surface-raised/50 px-4 py-8 text-center">
        <p className="text-sm text-[#8e96a3]">No saved foods yet.</p>
        {onManageFoods && (
          <button
            type="button"
            onClick={onManageFoods}
            className="mt-3 text-xs font-bold uppercase tracking-[0.12em] text-whoop-teal underline underline-offset-4"
          >
            Add foods to your library
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {componentFoods.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="whoop-eyebrow">Your plate</h2>
          {componentFoods.map(({ component, food }) => (
            <div
              key={component.foodId}
              className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-surface-raised p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{food.name}</p>
                <p className="text-xs font-medium tabular-nums text-[#8e96a3]">
                  {Math.round(food.calories * component.quantity)} kcal
                </p>
              </div>
              <QuantityStepper
                value={component.quantity}
                onChange={(quantity) => updateQuantity(component.foodId, quantity)}
              />
              <button
                type="button"
                onClick={() => removeFood(component.foodId)}
                aria-label={`Remove ${food.name}`}
                className="rounded-md p-2 text-[#6b7380] transition hover:bg-whoop-red/15 hover:text-[#ff4d67]"
              >
                <RemoveIcon />
              </button>
            </div>
          ))}
          <div className="rounded-lg border border-border bg-surface-raised p-3.5">
            <p className="whoop-eyebrow mb-2">Total</p>
            <MacroChips macros={totals} size="md" />
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="whoop-eyebrow">Add foods</h2>
          {onManageFoods && (
            <button
              type="button"
              onClick={onManageFoods}
              className="text-[11px] font-bold uppercase tracking-[0.12em] text-whoop-teal transition hover:text-white"
            >
              Manage foods
            </button>
          )}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved foods…"
          className="whoop-input"
        />

        <div className="max-h-52 space-y-1.5 overflow-y-auto">
          {availableFoods.length === 0 ? (
            <p className="py-4 text-center text-sm text-[#6b7380]">No foods match.</p>
          ) : (
            availableFoods.map((food) => {
              const added = components.some((c) => c.foodId === food.id);
              return (
                <button
                  key={food.id}
                  type="button"
                  disabled={added}
                  onClick={() => addFood(food.id)}
                  className="flex w-full items-center justify-between rounded-lg border border-white/[0.06] bg-surface-raised px-3.5 py-2.5 text-left transition hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="text-sm font-medium text-white">{food.name}</span>
                  <span className="text-xs font-bold tabular-nums text-whoop-teal">
                    {food.calories} kcal
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

function QuantityStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const step = (delta: number) => {
    const next = Math.round((value + delta) * 2) / 2;
    if (next >= 0.5) onChange(next);
  };

  return (
    <div className="flex items-center gap-1 rounded-md border border-border-strong bg-surface-elevated">
      <button
        type="button"
        onClick={() => step(-0.5)}
        className="px-2.5 py-1 text-[#8e96a3] transition hover:text-white"
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className="min-w-[2rem] text-center text-sm font-bold tabular-nums text-white">
        {value}
      </span>
      <button
        type="button"
        onClick={() => step(0.5)}
        className="px-2.5 py-1 text-[#8e96a3] transition hover:text-white"
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}

function RemoveIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
