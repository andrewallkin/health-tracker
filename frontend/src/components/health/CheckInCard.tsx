import type { SevenDayWeightAverage } from "../../lib/checkIn";
import { formatSevenDayAvgKg, formatWeightKg } from "../../lib/checkIn";
import type { CheckIn } from "../../types/health";
import { ScaleIcon } from "../shared/Icons";
import { MealPhotoView } from "../nutrition/shared/MealPhotoView";

interface CheckInCardProps {
  checkIn: CheckIn;
  sevenDayAvg?: SevenDayWeightAverage | null;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting?: boolean;
  hidePhotos?: boolean;
}

export function CheckInCard({
  checkIn,
  sevenDayAvg = null,
  onEdit,
  onDelete,
  isDeleting = false,
  hidePhotos = false,
}: CheckInCardProps) {
  return (
    <section className="whoop-card-hero p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="whoop-eyebrow flex items-center gap-2 text-whoop-teal">
          <ScaleIcon size={14} />
          Body Weight
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={onEdit}
            disabled={isDeleting}
            className="whoop-btn-secondary px-3 py-1.5 text-[11px]"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={isDeleting}
            className="whoop-btn-danger px-3 py-1.5 text-[11px]"
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      {checkIn.weightKg !== null ? (
        <p className="whoop-metric mt-3 text-5xl font-extrabold leading-none text-white">
          {formatWeightKg(checkIn.weightKg)}
          <span className="ml-2 font-sans text-sm font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
            kg
          </span>
        </p>
      ) : (
        <p className="mt-3 text-sm font-semibold uppercase tracking-[0.1em] text-[#6b7380]">
          Photos only
        </p>
      )}
      {sevenDayAvg && (
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#8e96a3]">
          7-Day Avg{" "}
          <span className="tabular-nums text-white">
            {formatSevenDayAvgKg(sevenDayAvg.averageKg)} kg
          </span>
          <span className="text-[#58606e]"> · {sevenDayAvg.sampleCount}/7 days</span>
        </p>
      )}

      {!hidePhotos && checkIn.photos.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-5">
          {checkIn.photos.map((photo) => (
            <MealPhotoView
              key={photo.id}
              src={photo.imageUrl}
              alt="Check-in progress photo"
            />
          ))}
        </div>
      )}
    </section>
  );
}
