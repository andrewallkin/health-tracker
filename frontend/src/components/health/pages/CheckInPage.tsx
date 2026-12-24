import { useState, type ReactNode } from "react";
import { isCheckInValid, MAX_WEIGHT_KG, MIN_WEIGHT_KG, parseWeightKg } from "../../../lib/checkIn";
import type { CheckIn } from "../../../types/health";
import { PageShell } from "../../layout/PageShell";
import { DecimalInput } from "../../shared/DecimalInput";
import { CheckInPhotoPicker, type CheckInPhotoItem } from "../CheckInPhotoPicker";

interface CheckInPageProps {
  checkInDate: string;
  initialCheckIn?: CheckIn;
  onBack: () => void;
  onConfirm: (payload: { weightKg: number | null; photoPaths: string[] }) => void | Promise<void>;
}

export function CheckInPage({
  checkInDate,
  initialCheckIn,
  onBack,
  onConfirm,
}: CheckInPageProps) {
  const [weight, setWeight] = useState(
    initialCheckIn?.weightKg != null ? String(initialCheckIn.weightKg) : "",
  );
  const [photos, setPhotos] = useState<CheckInPhotoItem[]>(
    () =>
      initialCheckIn?.photos.map((photo) => ({
        path: photo.imagePath,
        displayUrl: photo.imageUrl,
      })) ?? [],
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const photoPaths = photos.map((photo) => photo.path);
  const isValid = isCheckInValid(weight, photoPaths);

  const handleConfirm = async () => {
    if (!isValid) return;
    setIsSaving(true);
    setError(null);
    try {
      await onConfirm({
        weightKg: parseWeightKg(weight),
        photoPaths,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save check-in.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageShell
      title={initialCheckIn ? "Edit check-in" : "Add check-in"}
      subtitle={`Weight and/or progress photos · ${checkInDate}`}
      onBack={onBack}
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={!isValid || isSaving}
            onClick={handleConfirm}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[712px] py-3.5 shadow-xl shadow-black/70"
          >
            {isSaving ? "Saving…" : initialCheckIn ? "Save changes" : "Save check-in"}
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

        <div className="whoop-card p-5">
          <Field label={`Weight (kg, optional · ${MIN_WEIGHT_KG}–${MAX_WEIGHT_KG})`}>
            <DecimalInput
              value={weight}
              onChange={setWeight}
              placeholder="e.g. 82.5"
              className="whoop-input"
            />
          </Field>
        </div>

        <div className="whoop-card p-5">
          <CheckInPhotoPicker photos={photos} onChange={setPhotos} />
        </div>

        <p className="text-xs font-medium text-[#6b7380]">
          Add at least a weight or one photo for {checkInDate}.
        </p>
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
