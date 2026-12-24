import { useMemo, useState, type ReactNode } from "react";
import {
  componentsToMealItems,
  sumFoodComponents,
  type FoodComponentSelection,
} from "../../../lib/composeFoods";
import { parseNonNegative, parsePositive } from "../../../lib/numericInput";
import type { NewSavedMealPayload } from "../../../lib/savedMeal";
import type { SavedFood, SavedMeal } from "../../../types/nutrition";
import { useConfirm } from "../../../context/useConfirm";
import { useEnergyInput } from "../../../hooks/useEnergyInput";
import { MacroChips } from "../dashboard/MacroChips";
import { EnergyInputFields } from "../shared/EnergyInputFields";
import { FoodComposer } from "../shared/FoodComposer";
import { MealPhotoPicker } from "../shared/MealPhotoPicker";
import { PageShell } from "../../layout/PageShell";
import { DecimalInput } from "../../shared/DecimalInput";

type MealMode = "manual" | "composed";

interface NewMealPageProps {
  savedFoods: SavedFood[];
  initialMeal?: SavedMeal;
  onBack: () => void;
  onSave: (payload: NewSavedMealPayload) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
  onManageFoods?: () => void;
}

export function NewMealPage({
  savedFoods,
  initialMeal,
  onBack,
  onSave,
  onDelete,
  onManageFoods,
}: NewMealPageProps) {
  const confirm = useConfirm();
  const isEditing = Boolean(initialMeal);
  const initialMode: MealMode = initialMeal?.kind === "composed" ? "composed" : "manual";

  const [mode, setMode] = useState<MealMode>(initialMode);
  const [name, setName] = useState(initialMeal?.name ?? "");
  const [description, setDescription] = useState(initialMeal?.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | undefined>(initialMeal?.imageUrl);
  const { kilojoules, calories, onKilojoulesChange, onCaloriesChange } = useEnergyInput(
    initialMeal?.calories,
  );
  const [protein, setProtein] = useState(String(initialMeal?.protein ?? ""));
  const [carbs, setCarbs] = useState(String(initialMeal?.carbs ?? ""));
  const [fat, setFat] = useState(String(initialMeal?.fat ?? ""));
  const [components, setComponents] = useState<FoodComponentSelection[]>(() =>
    initialMeal?.kind === "composed"
      ? initialMeal.items.map((item) => ({
          foodId: item.foodId,
          quantity: item.quantity,
        }))
      : [],
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const composedTotals = useMemo(
    () => sumFoodComponents(savedFoods, components),
    [savedFoods, components],
  );

  const manualPayload: NewSavedMealPayload = {
    name,
    description: description.trim() || undefined,
    imageUrl,
    calories: parsePositive(calories),
    protein: parseNonNegative(protein),
    carbs: parseNonNegative(carbs),
    fat: parseNonNegative(fat),
  };

  const isManualValid = name.trim().length > 0 && manualPayload.calories! > 0;
  const isComposedValid =
    name.trim().length > 0 && components.length > 0 && composedTotals.calories > 0;
  const isValid = mode === "manual" ? isManualValid : isComposedValid;

  const handleSave = async () => {
    if (!isValid) return;
    setIsSaving(true);
    setError(null);
    try {
      if (mode === "manual") {
        await onSave(manualPayload);
      } else {
        await onSave({
          name: name.trim(),
          description: description.trim() || undefined,
          imageUrl,
          items: componentsToMealItems(components),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save meal.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    setIsDeleting(true);
    setError(null);
    try {
      await onDelete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete meal.");
    } finally {
      setIsDeleting(false);
    }
  };

  const requestDelete = () => {
    void (async () => {
      const ok = await confirm({
        title: "Delete saved meal?",
        message: "Past log entries will stay but will no longer link to this meal.",
        confirmLabel: "Delete",
        destructive: true,
      });
      if (ok) await handleDelete();
    })();
  };

  return (
    <PageShell
      title={isEditing ? "Edit meal" : "New meal"}
      subtitle="Save to your library for quick logging"
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={!isValid || isSaving || isDeleting}
            onClick={handleSave}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[712px] py-3.5 shadow-xl shadow-black/70"
          >
            {isSaving ? "Saving…" : isEditing ? "Save changes" : "Save meal"}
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

        {!isEditing && <ModeToggle mode={mode} onChange={setMode} />}

        {isEditing && initialMeal?.kind === "composed" && (
          <p className="whoop-eyebrow text-whoop-teal">Composed meal — edit foods below</p>
        )}

        <div className="whoop-card space-y-4 p-5">
          <Field label="Name">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Chicken, rice, and vegetables"
              className="whoop-input"
            />
          </Field>

          <Field label="Description (optional)">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                mode === "manual"
                  ? "One serving · grilled chicken, ½ cup rice…"
                  : "Weekday lunch prep, serves 1…"
              }
              rows={2}
              className="whoop-input resize-none"
            />
          </Field>
        </div>

        <div className="whoop-card p-5">
          <MealPhotoPicker imageUrl={imageUrl} onChange={setImageUrl} />
        </div>

        {mode === "manual" && (
          <>
            <section className="whoop-card p-5">
              <h2 className="whoop-eyebrow mb-3">Nutrition per serving</h2>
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

            {isManualValid && (
              <PreviewSection
                macros={{
                  calories: manualPayload.calories!,
                  protein: manualPayload.protein!,
                  carbs: manualPayload.carbs!,
                  fat: manualPayload.fat!,
                }}
              />
            )}
          </>
        )}

        {mode === "composed" && (
          <>
            <div className="whoop-card p-5">
              <FoodComposer
                savedFoods={savedFoods}
                components={components}
                onChange={setComponents}
                onManageFoods={onManageFoods}
              />
            </div>

            {isComposedValid && <PreviewSection macros={composedTotals} />}
          </>
        )}

        {isEditing && onDelete && (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={isDeleting}
              onClick={requestDelete}
              className="whoop-btn-danger px-5 py-2.5"
            >
              {isDeleting ? "Deleting…" : "Delete saved meal"}
            </button>
          </div>
        )}
      </div>
    </PageShell>
  );
}

function ModeToggle({
  mode,
  onChange,
}: {
  mode: MealMode;
  onChange: (mode: MealMode) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-elevated p-1">
      <button
        type="button"
        onClick={() => onChange("manual")}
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
        onClick={() => onChange("composed")}
        className={`rounded-md py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${
          mode === "composed"
            ? "bg-whoop-teal text-[#050809]"
            : "text-[#8e96a3] hover:text-white"
        }`}
      >
        From foods
      </button>
    </div>
  );
}

function PreviewSection({
  macros,
}: {
  macros: { calories: number; protein: number; carbs: number; fat: number };
}) {
  return (
    <section className="whoop-card p-5">
      <h2 className="whoop-eyebrow mb-3">Preview</h2>
      <MacroChips macros={macros} size="md" />
    </section>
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
