import { useMemo, useState, type ReactNode } from "react";
import { addToDayLabel } from "../../../lib/logLabels";
import type { FoodComponentSelection } from "../../../lib/composeFoods";
import { sumFoodComponents } from "../../../lib/composeFoods";
import { parseNonNegative } from "../../../lib/numericInput";
import { defaultMealSlot, type QuickLogPayload } from "../../../lib/quickLog";
import type { LogEntry, MealSlot, SavedFood } from "../../../types/nutrition";
import { useEnergyInput } from "../../../hooks/useEnergyInput";
import { MacroChips } from "../dashboard/MacroChips";
import { EnergyInputFields } from "../shared/EnergyInputFields";
import { FoodComposer } from "../shared/FoodComposer";
import { PageShell } from "../../layout/PageShell";
import { DecimalInput } from "../../shared/DecimalInput";

type QuickLogMode = "manual" | "composed";

interface QuickLogPageProps {
  logDate: string;
  savedFoods: SavedFood[];
  isEditing?: boolean;
  initialEntry?: LogEntry;
  onBack: () => void;
  onConfirm: (payload: QuickLogPayload) => void | Promise<void>;
  onManageFoods?: () => void;
}

const slots: { value: MealSlot; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

export function QuickLogPage({
  logDate,
  savedFoods,
  isEditing = false,
  initialEntry,
  onBack,
  onConfirm,
  onManageFoods,
}: QuickLogPageProps) {
  const [mode, setMode] = useState<QuickLogMode>("manual");
  const [name, setName] = useState(initialEntry?.name ?? "");
  const [slot, setSlot] = useState<MealSlot>(initialEntry?.slot ?? defaultMealSlot());
  const { kilojoules, calories, onKilojoulesChange, onCaloriesChange } = useEnergyInput(
    initialEntry?.calories,
  );
  const [protein, setProtein] = useState(String(initialEntry?.protein ?? ""));
  const [carbs, setCarbs] = useState(String(initialEntry?.carbs ?? ""));
  const [fat, setFat] = useState(String(initialEntry?.fat ?? ""));
  const [components, setComponents] = useState<FoodComponentSelection[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const composedTotals = useMemo(
    () => sumFoodComponents(savedFoods, components),
    [savedFoods, components],
  );

  const manualPayload: QuickLogPayload = {
    name,
    slot,
    calories: parseNonNegative(calories),
    protein: parseNonNegative(protein),
    carbs: parseNonNegative(carbs),
    fat: parseNonNegative(fat),
  };

  const isManualValid = name.trim().length > 0 && manualPayload.calories > 0;
  const isComposedValid =
    name.trim().length > 0 && components.length > 0 && composedTotals.calories > 0;
  const isValid = isEditing
    ? isManualValid
    : mode === "manual"
      ? isManualValid
      : isComposedValid;

  const handleConfirm = async () => {
    if (!isValid) return;
    setIsSaving(true);
    setError(null);
    try {
      if (isEditing || mode === "manual") {
        await onConfirm(manualPayload);
      } else {
        await onConfirm({
          name: name.trim(),
          slot,
          ...composedTotals,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      setIsSaving(false);
    }
  };

  const subtitle = isEditing
    ? undefined
    : mode === "manual"
      ? "One-off item, not saved to library"
      : "Built from saved foods";

  return (
    <PageShell
      title={isEditing ? "Edit entry" : "Quick log"}
      subtitle={subtitle}
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={!isValid || isSaving}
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

        {!isEditing && (
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-elevated p-1">
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`rounded-md py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${
                mode === "manual"
                  ? "bg-whoop-teal text-[#050809]"
                  : "text-[#8e96a3] hover:text-white"
              }`}
            >
              Manual
            </button>
            <button
              type="button"
              onClick={() => setMode("composed")}
              className={`rounded-md py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${
                mode === "composed"
                  ? "bg-whoop-teal text-[#050809]"
                  : "text-[#8e96a3] hover:text-white"
              }`}
            >
              From foods
            </button>
          </div>
        )}

        <div className="whoop-card space-y-5 p-5">
          <Field label="Name">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Chicken sandwich"
              className="whoop-input"
            />
          </Field>

          <section>
            <h2 className="whoop-eyebrow mb-2.5">Meal slot</h2>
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
        </div>

        {(isEditing || mode === "manual") && (
          <section className="whoop-card p-5">
            <h2 className="whoop-eyebrow mb-3">Nutrition</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <EnergyInputFields
                kilojoules={kilojoules}
                calories={calories}
                onKilojoulesChange={onKilojoulesChange}
                onCaloriesChange={onCaloriesChange}
                inputClass="whoop-input"
              />
              <Field label="Protein (g)">
                <DecimalInput value={protein} onChange={setProtein} placeholder="0" className="whoop-input" />
              </Field>
              <Field label="Carbs (g)">
                <DecimalInput value={carbs} onChange={setCarbs} placeholder="0" className="whoop-input" />
              </Field>
              <Field label="Fat (g)">
                <DecimalInput value={fat} onChange={setFat} placeholder="0" className="whoop-input" />
              </Field>
            </div>
          </section>
        )}

        {!isEditing && mode === "composed" && (
          <div className="whoop-card p-5">
            <FoodComposer
              savedFoods={savedFoods}
              components={components}
              onChange={setComponents}
              onManageFoods={onManageFoods}
            />
          </div>
        )}

        {isValid && (
          <section className="whoop-card p-5">
            <h2 className="whoop-eyebrow mb-3">Preview</h2>
            <MacroChips
              macros={!isEditing && mode === "composed" ? composedTotals : manualPayload}
              size="md"
            />
          </section>
        )}
      </div>
    </PageShell>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="whoop-eyebrow mb-2 block">{label}</span>
      {children}
    </label>
  );
}
