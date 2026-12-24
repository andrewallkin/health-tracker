import type { MacroTotals } from "../../../types/nutrition";

interface RemainingBudgetProps {
  remaining: MacroTotals;
}

const items = [
  {
    key: "calories" as const,
    label: "Calories",
    shortLabel: "KCAL",
    unit: "",
    accentClass: "text-whoop-teal",
    dotClass: "bg-whoop-teal",
  },
  {
    key: "protein" as const,
    label: "Protein",
    shortLabel: "PROTEIN",
    unit: "g",
    accentClass: "text-protein",
    dotClass: "bg-protein",
  },
  {
    key: "carbs" as const,
    label: "Carbs",
    shortLabel: "CARBS",
    unit: "g",
    accentClass: "text-carbs",
    dotClass: "bg-carbs",
  },
  {
    key: "fat" as const,
    label: "Fat",
    shortLabel: "FAT",
    unit: "g",
    accentClass: "text-fat",
    dotClass: "bg-fat",
  },
];

export function RemainingBudget({ remaining }: RemainingBudgetProps) {
  return (
    <section aria-label="Remaining budget" className="whoop-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="whoop-eyebrow">Remaining Budget</h2>
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#58606e]">
          Daily target
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {items.map(({ key, label, shortLabel, unit, accentClass, dotClass }) => {
          const value = remaining[key];
          const isOver = value < 0;
          const display = Math.abs(value);

          return (
            <div
              key={key}
              className={`rounded-lg border px-3 py-3 transition ${
                isOver
                  ? "border-whoop-red/35 bg-whoop-red/[0.08]"
                  : "border-white/[0.06] bg-surface-raised"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${isOver ? "bg-whoop-red" : dotClass}`}
                />
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                    isOver ? "text-[#ff4d67]" : accentClass
                  }`}
                >
                  {shortLabel}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span
                  className={`whoop-metric text-2xl font-bold leading-none ${
                    isOver ? "text-[#ff4d67]" : "text-white"
                  }`}
                >
                  {display.toLocaleString()}
                </span>
                {unit && (
                  <span className="text-xs font-semibold text-[#8e96a3]">{unit}</span>
                )}
              </div>
              <span
                className={`mt-1 block text-[10px] font-bold uppercase tracking-[0.12em] ${
                  isOver ? "text-[#ff4d67]" : "text-[#58606e]"
                }`}
              >
                {isOver ? "Over" : "Left"}
              </span>
              <span className="sr-only">
                {label}: {display}
                {unit} {isOver ? "over" : "remaining"}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
