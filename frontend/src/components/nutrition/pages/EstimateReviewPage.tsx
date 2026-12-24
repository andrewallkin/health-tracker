import { useState, type ReactNode } from "react";
import { selectedEstimateImageUrl } from "../../../lib/foodEstimate";
import { addToDayLabel, confirmLogLabel } from "../../../lib/logLabels";
import { parseNonNegative, parsePositive } from "../../../lib/numericInput";
import { defaultMealSlot } from "../../../lib/quickLog";
import type {
  DescribeFoodInput,
  FoodEstimate,
  ReviewConfirmOptions,
  ReviewedFoodPayload,
} from "../../../types/foodEstimate";
import type { MealSlot } from "../../../types/nutrition";
import { useEnergyInput } from "../../../hooks/useEnergyInput";
import { MacroChips } from "../dashboard/MacroChips";
import { EnergyInputFields } from "../shared/EnergyInputFields";
import { MealPhotoView } from "../shared/MealPhotoView";
import { PageShell } from "../../layout/PageShell";
import { DecimalInput } from "../../shared/DecimalInput";

interface EstimateReviewPageProps {
  input: DescribeFoodInput;
  estimate: FoodEstimate;
  logDate: string;
  onBack: () => void;
  onConfirm: (payload: ReviewedFoodPayload, options: ReviewConfirmOptions) => void | Promise<void>;
}

const slots: { value: MealSlot; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

export function EstimateReviewPage({
  input,
  estimate,
  logDate,
  onBack,
  onConfirm,
}: EstimateReviewPageProps) {
  const [name, setName] = useState(estimate.name);
  const [slot, setSlot] = useState<MealSlot>(defaultMealSlot());
  const { kilojoules, calories, onKilojoulesChange, onCaloriesChange } = useEnergyInput(
    estimate.calories_kcal,
  );
  const [protein, setProtein] = useState(String(estimate.macros_g.protein));
  const [carbs, setCarbs] = useState(String(estimate.macros_g.carbs));
  const [fat, setFat] = useState(String(estimate.macros_g.fat));
  const [addToDay, setAddToDay] = useState(true);
  const [saveAsMeal, setSaveAsMeal] = useState(false);
  const [saveAsFood, setSaveAsFood] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const selectedImageUrl = selectedEstimateImageUrl(input.photoUrls, selectedPhotoIndex);

  const payload: ReviewedFoodPayload = {
    name,
    slot,
    calories: parsePositive(calories),
    protein: parseNonNegative(protein),
    carbs: parseNonNegative(carbs),
    fat: parseNonNegative(fat),
    description: input.note.trim() || undefined,
    imageUrl: selectedImageUrl,
  };

  const isValid = name.trim().length > 0 && payload.calories > 0;
  const canConfirm = isValid && (addToDay || saveAsMeal || saveAsFood);

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsSaving(true);
    setError(null);
    try {
      await onConfirm(payload, { addToDay, saveAsMeal, saveAsFood });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageShell
      title="Review estimate"
      subtitle="Verify values before logging or saving"
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={!canConfirm || isSaving}
            onClick={handleConfirm}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[712px] py-3.5 shadow-xl shadow-black/70"
          >
            {isSaving ? "Saving…" : confirmLogLabel(addToDay, saveAsMeal, saveAsFood, logDate)}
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

        {input.photoUrls.length > 0 && (
          <section className="whoop-card p-5">
            <h2 className="whoop-eyebrow mb-3">Photo for this entry</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {input.photoUrls.map((url, index) => {
                const selected = index === selectedPhotoIndex;
                return (
                  <button
                    key={`${url}-${index}`}
                    type="button"
                    onClick={() => setSelectedPhotoIndex(index)}
                    className={`relative overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? "border-whoop-teal ring-2 ring-whoop-teal/50"
                        : "border-border hover:border-border-strong"
                    }`}
                    aria-pressed={selected}
                  >
                    <MealPhotoView src={url} alt={`Estimate photo ${index + 1}`} />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {isValid && (
          <section className="whoop-card p-5">
            <h2 className="whoop-eyebrow mb-3">Preview</h2>
            <MacroChips macros={payload} size="md" />
          </section>
        )}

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
              <DecimalInput value={protein} onChange={setProtein} className="whoop-input" />
            </Field>
            <Field label="Carbs (g)">
              <DecimalInput value={carbs} onChange={setCarbs} className="whoop-input" />
            </Field>
            <Field label="Fat (g)">
              <DecimalInput value={fat} onChange={setFat} className="whoop-input" />
            </Field>
          </div>
        </section>

        <section className="whoop-card p-5">
          <h2 className="mb-2 text-base font-bold text-white">{estimate.name}</h2>
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge
              label={estimate.source === "label" ? "From label" : "Estimated"}
              color={
                estimate.source === "label"
                  ? "border-whoop-green/35 bg-whoop-green/10 text-whoop-green"
                  : "border-whoop-teal/35 bg-whoop-teal/10 text-whoop-teal"
              }
            />
            <Badge
              label={`${estimate.confidence} confidence`}
              color={confidenceColor(estimate.confidence)}
            />
          </div>
          <p className="text-sm leading-relaxed text-[#d5dae2]">{estimate.summary}</p>
          {estimate.assumptions.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {estimate.assumptions.map((item) => (
                <li key={item} className="flex gap-2 text-xs leading-relaxed text-[#8e96a3]">
                  <span className="text-whoop-teal">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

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

        <section className="whoop-card p-5">
          <p className="whoop-eyebrow mb-3">Actions</p>
          <div className="space-y-2.5">
            <ToggleOption
              checked={addToDay}
              onChange={setAddToDay}
              label={addToDayLabel(logDate)}
              description={`Log as ${slot}`}
            />
            <ToggleOption
              checked={saveAsMeal}
              onChange={setSaveAsMeal}
              label="Save as meal"
              description="Reuse this combination later"
            />
            <ToggleOption
              checked={saveAsFood}
              onChange={setSaveAsFood}
              label="Save as food"
              description="Add to your food library"
            />
          </div>
        </section>
      </div>
    </PageShell>
  );
}

function ToggleOption({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left transition ${
        checked
          ? "border-whoop-teal/50 bg-whoop-teal/10"
          : "border-border bg-surface-raised hover:border-border-strong"
      }`}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
          checked
            ? "border-whoop-teal bg-whoop-teal text-[#050809]"
            : "border-border-strong bg-transparent"
        }`}
      >
        {checked && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M5 13l4 4L19 7" />
          </svg>
        )}
      </span>
      <span>
        <span className="block text-sm font-semibold text-white">{label}</span>
        <span className="block text-xs text-[#8e96a3]">{description}</span>
      </span>
    </button>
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

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span className={`rounded border px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] ${color}`}>
      {label}
    </span>
  );
}

function confidenceColor(confidence: FoodEstimate["confidence"]): string {
  if (confidence === "high") return "border-whoop-green/35 bg-whoop-green/10 text-whoop-green";
  if (confidence === "medium") return "border-whoop-yellow/35 bg-whoop-yellow/10 text-whoop-yellow";
  return "border-whoop-red/35 bg-whoop-red/10 text-[#ff4d67]";
}
