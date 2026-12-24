import type { MacroTotals } from "../../../types/nutrition";

interface MacroChipsProps {
  macros: MacroTotals;
  size?: "sm" | "md";
}

export function MacroChips({ macros, size = "sm" }: MacroChipsProps) {
  const text = size === "sm" ? "text-[11px]" : "text-xs";

  return (
    <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
      <span
        className={`rounded border border-whoop-teal/30 bg-whoop-teal/10 px-2 py-0.5 font-bold uppercase tracking-[0.06em] text-whoop-teal ${text}`}
      >
        {macros.calories} kcal
      </span>
      <MacroChip
        label="P"
        value={macros.protein}
        color="border-protein/25 bg-protein/10 text-protein"
        text={text}
      />
      <MacroChip
        label="C"
        value={macros.carbs}
        color="border-carbs/25 bg-carbs/10 text-carbs"
        text={text}
      />
      <MacroChip
        label="F"
        value={macros.fat}
        color="border-fat/25 bg-fat/10 text-fat"
        text={text}
      />
    </div>
  );
}

function MacroChip({
  label,
  value,
  color,
  text,
}: {
  label: string;
  value: number;
  color: string;
  text: string;
}) {
  return (
    <span className={`rounded border px-2 py-0.5 font-semibold ${color} ${text}`}>
      {label} {value}g
    </span>
  );
}
