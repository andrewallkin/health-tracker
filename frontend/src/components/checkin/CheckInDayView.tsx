import type { CheckIn } from "../../types/health";
import { useConfirm } from "../../context/useConfirm";
import {
  formatSevenDayAvgKg,
  formatSignedKg,
  ROLLING_AVG_DELTA_PERIODS,
  type RollingAverageDelta,
  type SevenDayWeightAverage,
} from "../../lib/checkIn";
import { addDays, formatDayHeader, isToday, toDateKey } from "../../lib/dates";
import { PAGE_SHELL } from "../../lib/layout";
import { isFutureDate } from "../../lib/logLabels";
import { PlusIcon, ScaleIcon } from "../shared/Icons";
import { DateNav } from "../layout/DateNav";
import { CheckInCard } from "../health/CheckInCard";
import { MealPhotoView } from "../nutrition/shared/MealPhotoView";

interface CheckInDayViewProps {
  selectedDate: string;
  checkIn: CheckIn | null;
  sevenDayAvg?: SevenDayWeightAverage | null;
  rollingDeltas?: Array<RollingAverageDelta | null>;
  checkInLoading?: boolean;
  checkInLoadError?: string | null;
  deleteCheckInError?: string | null;
  isDeletingCheckIn?: boolean;
  onDateChange: (dateKey: string) => void;
  onAddCheckIn: () => void;
  onEditCheckIn: () => void;
  onDeleteCheckIn: () => void;
  onDismissDeleteCheckInError?: () => void;
}

export function CheckInDayView({
  selectedDate,
  checkIn,
  sevenDayAvg = null,
  rollingDeltas = [null, null, null, null],
  checkInLoading = false,
  checkInLoadError = null,
  deleteCheckInError = null,
  isDeletingCheckIn = false,
  onDateChange,
  onAddCheckIn,
  onEditCheckIn,
  onDeleteCheckIn,
  onDismissDeleteCheckInError,
}: CheckInDayViewProps) {
  const confirm = useConfirm();
  const title = isToday(selectedDate) ? "Today" : formatDayHeader(selectedDate);
  const future = isFutureDate(selectedDate);

  const handleDelete = () => {
    void (async () => {
      const ok = await confirm({
        title: "Delete check-in?",
        message: "This will remove the check-in and its photos for this day.",
        confirmLabel: "Delete",
        destructive: true,
      });
      if (ok) onDeleteCheckIn();
    })();
  };

  return (
    <div className={PAGE_SHELL}>
      <DateNav
        label={title}
        sublabel={isToday(selectedDate) ? formatDayHeader(selectedDate) : "Daily check-in"}
        onPrev={() => onDateChange(addDays(selectedDate, -1))}
        onNext={() => onDateChange(addDays(selectedDate, 1))}
        onJumpToday={() => onDateChange(toDateKey())}
        showToday={!isToday(selectedDate)}
        disableNext={future}
      />

      {future ? (
        <div className="whoop-card border-dashed px-6 py-16 text-center">
          <p className="whoop-eyebrow">No check-ins for future dates</p>
        </div>
      ) : (
        <>
          {deleteCheckInError && (
            <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-4 py-3">
              <p className="text-sm text-[#ff7085]">{deleteCheckInError}</p>
              {onDismissDeleteCheckInError && (
                <button
                  type="button"
                  onClick={onDismissDeleteCheckInError}
                  className="shrink-0 text-xs font-bold uppercase tracking-[0.12em] text-[#ff7085]"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}

          {checkInLoadError && (
            <div className="mb-4 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-4 py-3">
              <p className="text-sm text-[#ff7085]">{checkInLoadError}</p>
              <p className="mt-1 text-xs text-[#ff7085]/70">
                If this persists, run database migrations on the backend.
              </p>
            </div>
          )}

          {checkInLoading ? (
            <div className="whoop-card px-6 py-16 text-center">
              <p className="whoop-eyebrow">Loading check-in telemetry…</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              {/* Left Weight & Rolling Deltas Column */}
              <div className="space-y-4 lg:col-span-5">
                {checkIn ? (
                  <CheckInCard
                    checkIn={checkIn}
                    sevenDayAvg={sevenDayAvg}
                    onEdit={onEditCheckIn}
                    onDelete={handleDelete}
                    isDeleting={isDeletingCheckIn}
                    hidePhotos
                  />
                ) : (
                  <div className="whoop-card-hero p-6 text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border-strong bg-surface-raised text-whoop-teal">
                      <ScaleIcon size={22} />
                    </span>
                    <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
                      No check-in logged
                    </p>
                    {sevenDayAvg && (
                      <p className="mt-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#6b7380]">
                        7-Day Avg{" "}
                        <span className="tabular-nums text-white">
                          {formatSevenDayAvgKg(sevenDayAvg.averageKg)} kg
                        </span>{" "}
                        · {sevenDayAvg.sampleCount}/7 days
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={onAddCheckIn}
                      className="whoop-btn-primary mt-5 w-full py-3"
                    >
                      <PlusIcon size={15} />
                      Add check-in
                    </button>
                  </div>
                )}

                <div className="whoop-card p-4 sm:p-5">
                  <p className="whoop-eyebrow mb-3.5">7-Day Avg Change</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {rollingDeltas.map((delta, index) => (
                      <div
                        key={ROLLING_AVG_DELTA_PERIODS[index].fullLabel}
                        className="whoop-tile px-3.5 py-3"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8e96a3]">
                          {delta?.label ?? ROLLING_AVG_DELTA_PERIODS[index].fullLabel}
                        </p>
                        <p
                          className={`whoop-metric mt-1.5 text-2xl font-bold leading-none ${
                            delta === null
                              ? "text-[#58606e]"
                              : delta.deltaKg < 0
                                ? "text-whoop-teal"
                                : delta.deltaKg > 0
                                  ? "text-[#ff4d67]"
                                  : "text-white"
                          }`}
                        >
                          {delta === null ? "—" : formatSignedKg(delta.deltaKg)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Progress Photos & Notes Column */}
              <div className="space-y-4 lg:col-span-7">
                <section className="whoop-card p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="whoop-eyebrow">Progress Photos</h2>
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums text-[#6b7380]">
                      {checkIn?.photos.length ?? 0} uploaded
                    </span>
                  </div>

                  {checkIn && checkIn.photos.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {checkIn.photos.map((photo) => (
                        <MealPhotoView
                          key={photo.id}
                          src={photo.imageUrl}
                          alt="Check-in progress photo"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border-strong bg-surface-raised/40 px-4 py-12 text-center">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6b7380]">
                        No progress photos for this day
                      </p>
                      <button
                        type="button"
                        onClick={onAddCheckIn}
                        className="whoop-btn-secondary mt-4 px-4 py-2 text-[11px]"
                      >
                        {checkIn ? "Add photos" : "Log check-in"}
                      </button>
                    </div>
                  )}
                </section>

                {checkIn?.notes && (
                  <section className="whoop-card p-4 sm:p-5">
                    <h2 className="whoop-eyebrow mb-2.5">Daily Notes</h2>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#d5dae2]">
                      {checkIn.notes}
                    </p>
                  </section>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
