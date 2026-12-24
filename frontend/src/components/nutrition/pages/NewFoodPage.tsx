import { useState, type ReactNode } from "react";
import { parseNonNegative, parsePositive } from "../../../lib/numericInput";
import type { NewSavedFoodPayload } from "../../../lib/savedFood";
import type { SavedFood } from "../../../types/nutrition";
import { useEnergyInput } from "../../../hooks/useEnergyInput";
import { MacroChips } from "../dashboard/MacroChips";
import { EnergyInputFields } from "../shared/EnergyInputFields";
import { MealPhotoPicker } from "../shared/MealPhotoPicker";
import { PageShell } from "../../layout/PageShell";
import { DecimalInput } from "../../shared/DecimalInput";

interface NewFoodPageProps {
  initialFood?: SavedFood;
  onBack: () => void;
  onSave: (payload: NewSavedFoodPayload, options?: { logToDay?: boolean }) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
}

export function NewFoodPage({ initialFood, onBack, onSave, onDelete }: NewFoodPageProps) {
  const isEditing = Boolean(initialFood);
  const [name, setName] = useState(initialFood?.name ?? "");
  const [description, setDescription] = useState(initialFood?.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | undefined>(initialFood?.imageUrl);
  const { kilojoules, calories, onKilojoulesChange, onCaloriesChange } = useEnergyInput(
    initialFood?.calories,
  );
  const [protein, setProtein] = useState(String(initialFood?.protein ?? ""));
  const [carbs, setCarbs] = useState(String(initialFood?.carbs ?? ""));
  const [fat, setFat] = useState(String(initialFood?.fat ?? ""));
  const [logToDay, setLogToDay] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const payload: NewSavedFoodPayload = {
    name,
    description: description.trim() || undefined,
    imageUrl,
    calories: parsePositive(calories),
    protein: parseNonNegative(protein),
    carbs: parseNonNegative(carbs),
    fat: parseNonNegative(fat),
  };

  const isValid = name.trim().length > 0 && payload.calories > 0;

  const handleSave = async () => {
    if (!isValid) return;
    setIsSaving(true);
    setError(null);
    try {
      await onSave(payload, !isEditing && logToDay ? { logToDay: true } : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save food.");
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
      setError(err instanceof Error ? err.message : "Could not delete food.");
    } finally {
      setIsDeleting(false);
    }
  };

  const requestDelete = () => {
    void handleDelete();
  };

  return (
    <PageShell
      title={isEditing ? "Edit food" : "New food"}
      subtitle="Save to library and log anytime"
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={!isValid || isSaving || isDeleting}
            onClick={handleSave}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[712px] py-3.5 shadow-xl shadow-black/70"
          >
            {isSaving ? "Saving…" : isEditing ? "Save changes" : "Save food"}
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

        <div className="whoop-card space-y-4 p-5">
          <Field label="Name">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Greek yogurt"
              className="whoop-input"
            />
          </Field>

          <Field label="Description (optional)">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Per 100g · or one medium apple…"
              rows={2}
              className="whoop-input resize-none"
            />
          </Field>
        </div>

        <div className="whoop-card p-5">
          <MealPhotoPicker imageUrl={imageUrl} onChange={setImageUrl} />
        </div>

        <section className="whoop-card p-5">
          <h2 className="whoop-eyebrow mb-3">Nutrition per portion</h2>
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

        {isValid && (
          <section className="whoop-card p-5">
            <h2 className="whoop-eyebrow mb-3">Preview</h2>
            <MacroChips macros={payload} size="md" />
          </section>
        )}

        {!isEditing && (
          <label className="whoop-card flex cursor-pointer items-center gap-3 px-4 py-3.5">
            <input
              type="checkbox"
              checked={logToDay}
              onChange={(e) => setLogToDay(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong bg-surface-raised accent-whoop-teal"
            />
            <span className="text-sm font-medium text-[#d5dae2]">Log to today after saving</span>
          </label>
        )}

        {isEditing && onDelete && (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={isDeleting}
              onClick={requestDelete}
              className="whoop-btn-danger px-5 py-2.5"
            >
              {isDeleting ? "Deleting…" : "Delete saved food"}
            </button>
          </div>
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
