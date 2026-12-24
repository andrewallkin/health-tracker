import type { DailyGoal, MacroTotals } from "../../../types/nutrition";

interface MacroBarsProps {
  consumed: MacroTotals;
  goal: DailyGoal;
}

const macros = [
  { key: "protein" as const, label: "Protein", color: "var(--color-protein)" },
  { key: "carbs" as const, label: "Carbs", color: "var(--color-carbs)" },
  { key: "fat" as const, label: "Fat", color: "var(--color-fat)" },
];

export function MacroBars({ consumed, goal }: MacroBarsProps) {
  return (
    <div>
      <h2 className="whoop-eyebrow mb-4">Macronutrients</h2>
      <div className="space-y-4">
        {macros.map(({ key, label, color }) => {
          const value = consumed[key];
          const target = goal[key];
          const percent = target > 0 ? Math.min(value / target, 1) : 0;
          const pctLabel = target > 0 ? Math.round((value / target) * 100) : 0;

          return (
            <div key={key}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#d5dae2]">
                    {label}
                  </span>
                </div>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-sm font-bold text-white">{value}g</span>
                  <span className="text-xs font-medium text-[#6b7380]">/ {target}g</span>
                  <span className="w-9 text-right text-[11px] font-bold text-[#8e96a3]">
                    {pctLabel}%
                  </span>
                </div>
              </div>
              <div className="h-2 overflow-hidden rounded-sm bg-[#1f242c]">
                <div
                  className="h-full transition-all duration-700 ease-out"
                  style={{
                    width: `${percent * 100}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
