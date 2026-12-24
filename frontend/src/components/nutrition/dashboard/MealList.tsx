import type { LogEntry, MealSlot } from "../../../types/nutrition";
import { useConfirm } from "../../../context/useConfirm";
import { MealCard } from "./MealCard";

interface MealListProps {
  entries: LogEntry[];
  onDeleteEntry: (id: string) => void;
  onEditEntry: (id: string) => void;
}

const slotOrder: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

const slotLabels: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

export function MealList({ entries, onDeleteEntry, onEditEntry }: MealListProps) {
  const confirm = useConfirm();

  const grouped = slotOrder
    .map((slot) => ({
      slot,
      items: entries.filter((e) => e.slot === slot),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <section className="whoop-card p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="whoop-eyebrow">Logged Meals</h2>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums text-[#6b7380]">
          {entries.length} {entries.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface-raised/50 px-4 py-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6b7380]">
            No meals logged for this day
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(({ slot, items }) => {
            const slotCalories = items.reduce((sum, item) => sum + item.calories, 0);
            return (
              <div key={slot}>
                <div className="mb-2.5 flex items-center justify-between border-b border-border pb-1.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b4bcc8]">
                    {slotLabels[slot]}
                  </h3>
                  <span className="text-[11px] font-bold tabular-nums text-[#8e96a3]">
                    {slotCalories.toLocaleString()} kcal
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((entry) => (
                    <MealCard
                      key={entry.id}
                      entry={entry}
                      onDelete={() => {
                        void (async () => {
                          const ok = await confirm({
                            title: "Delete log entry?",
                            message: `Remove "${entry.name}" from this day? This can't be undone.`,
                            confirmLabel: "Delete",
                            destructive: true,
                          });
                          if (ok) onDeleteEntry(entry.id);
                        })();
                      }}
                      onEdit={() => onEditEntry(entry.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
