import { useMemo, useState } from "react";

import type { SavedFood, SavedMeal } from "../../../types/nutrition";
import { PageShell } from "../../layout/PageShell";
import { SavedFoodCard } from "../shared/SavedFoodCard";
import { SavedMealCard } from "../shared/SavedMealCard";

type LibraryTab = "meals" | "foods";

interface SavedMealsPageProps {
  meals: SavedMeal[];
  foods: SavedFood[];
  initialTab?: LibraryTab;
  onBack: () => void;
  onCreateNewMeal: () => void;
  onCreateNewFood: () => void;
  onSelectMeal: (mealId: string) => void;
  onSelectFood: (foodId: string) => void;
  onEditMeal: (mealId: string) => void;
  onEditFood: (foodId: string) => void;
}

export function SavedMealsPage({
  meals,
  foods,
  initialTab = "foods",
  onBack,
  onCreateNewMeal,
  onCreateNewFood,
  onSelectMeal,
  onSelectFood,
  onEditMeal,
  onEditFood,
}: SavedMealsPageProps) {
  const [tab, setTab] = useState<LibraryTab>(initialTab);
  const [query, setQuery] = useState("");

  const filteredMeals = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return meals;
    return meals.filter(
      (meal) =>
        meal.name.toLowerCase().includes(q) ||
        meal.description?.toLowerCase().includes(q),
    );
  }, [meals, query]);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return foods.filter((food) => {
      if (!q) return true;
      return (
        food.name.toLowerCase().includes(q) ||
        food.description?.toLowerCase().includes(q)
      );
    });
  }, [foods, query]);

  const isMealsTab = tab === "meals";

  return (
    <PageShell title="Library" subtitle="Saved meals and reusable foods" onBack={onBack} wide>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-elevated p-1 sm:w-64 sm:shrink-0">
          <TabButton active={!isMealsTab} label="Foods" onClick={() => setTab("foods")} />
          <TabButton active={isMealsTab} label="Meals" onClick={() => setTab("meals")} />
        </div>

        <div className="flex flex-1 gap-2.5">
          <div className="relative min-w-0 flex-1">
            <SearchIcon />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your library…"
              className="whoop-input pl-9"
            />
          </div>
          <button
            type="button"
            onClick={isMealsTab ? onCreateNewMeal : onCreateNewFood}
            className="whoop-btn-primary shrink-0 px-4 py-2.5"
          >
            + New
          </button>
        </div>
      </div>

      {isMealsTab ? (
        filteredMeals.length === 0 ? (
          <div className="whoop-card border-dashed px-6 py-14 text-center">
            <p className="whoop-eyebrow">No meals match your search</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredMeals.map((meal) => (
              <SavedMealCard
                key={meal.id}
                meal={meal}
                onSelect={onSelectMeal}
                onEdit={onEditMeal}
              />
            ))}
          </div>
        )
      ) : filteredFoods.length === 0 ? (
        <div className="whoop-card border-dashed px-6 py-14 text-center">
          <p className="whoop-eyebrow">No foods match your search</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredFoods.map((food) => (
            <SavedFoodCard
              key={food.id}
              food={food}
              onSelect={onSelectFood}
              onEdit={onEditFood}
            />
          ))}
        </div>
      )}
    </PageShell>
  );
}

function TabButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${
        active
          ? "bg-whoop-teal text-[#050809]"
          : "text-[#8e96a3] hover:text-white"
      }`}
    >
      {label}
    </button>
  );
}

function SearchIcon() {
  return (
    <svg
      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6b7380]"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
