import { useState } from "react";
import { ApiError, estimateFood } from "../../../lib/api";
import { canEstimateFood } from "../../../lib/foodEstimate";
import type { DescribeFoodInput, FoodEstimate } from "../../../types/foodEstimate";
import {
  EstimatePhotoPicker,
  type EstimatePhotoItem,
} from "../shared/EstimatePhotoPicker";
import { PageShell } from "../../layout/PageShell";

interface DescribeFoodPageProps {
  initialInput?: DescribeFoodInput;
  hasApiKey: boolean;
  onBack: () => void;
  onOpenSettings: () => void;
  onEstimated: (input: DescribeFoodInput, estimate: FoodEstimate) => void;
}

export function DescribeFoodPage({
  initialInput,
  hasApiKey,
  onBack,
  onOpenSettings,
  onEstimated,
}: DescribeFoodPageProps) {
  const [note, setNote] = useState(initialInput?.note ?? "");
  const [photos, setPhotos] = useState<EstimatePhotoItem[]>(
    (initialInput?.photoUrls ?? []).map((path) => ({ path, displayUrl: path })),
  );
  const [isEstimating, setIsEstimating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canEstimate =
    hasApiKey &&
    canEstimateFood(
      note,
      photos.map((p) => p.path),
    );

  const handleEstimate = async () => {
    if (!canEstimate) return;

    const input: DescribeFoodInput = {
      note: note.trim(),
      photoUrls: photos.map((p) => p.path),
    };

    setIsEstimating(true);
    setError(null);
    try {
      const estimate = await estimateFood(input);
      onEstimated(input, estimate);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Could not generate an estimate. Try again.");
      }
    } finally {
      setIsEstimating(false);
    }
  };

  return (
    <PageShell
      title="AI estimate"
      subtitle="AI calorie and macro estimation"
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={!canEstimate || isEstimating}
            onClick={handleEstimate}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[712px] py-3.5 shadow-xl shadow-black/70"
          >
            {isEstimating ? "Estimating…" : "Estimate"}
          </button>
        </div>
      }
    >
      <div className="space-y-5 pb-28">
        {!hasApiKey && (
          <div className="rounded-xl border border-whoop-yellow/35 bg-whoop-yellow/10 px-4 py-3 text-sm text-whoop-yellow">
            <p>Add an OpenRouter API key in Settings to use AI estimates.</p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="mt-2 text-xs font-bold uppercase tracking-[0.12em] underline underline-offset-4 transition hover:text-white"
            >
              Open Settings
            </button>
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-4 py-3 text-sm text-[#ff7085]">
            {error}
            {error.includes("Settings") && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="font-bold underline underline-offset-2"
                >
                  Open Settings
                </button>
              </>
            )}
          </p>
        )}

        <div className="whoop-card p-5">
          <EstimatePhotoPicker photos={photos} onChange={setPhotos} />
        </div>

        <div className="whoop-card p-5">
          <label className="block">
            <span className="whoop-eyebrow mb-2 block">
              Description (optional if you added a photo)
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
              placeholder="Large salad with chicken, vinaigrette on the side"
              className="whoop-input resize-none"
            />
          </label>
        </div>
      </div>
    </PageShell>
  );
}
