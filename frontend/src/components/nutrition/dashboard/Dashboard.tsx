import { useConfirm } from "../../../context/useConfirm";
import { useHealthDay } from "../../../hooks/useHealthData";
import { getDailySummary } from "../../../lib/aggregates";
import { addDays, formatDayHeader, isToday, toDateKey } from "../../../lib/dates";
import { dayEnergyBalance } from "../../../lib/energyBalance";
import { PAGE_SHELL } from "../../../lib/layout";
import { isFutureDate } from "../../../lib/logLabels";
import type { DailyGoal, LogEntry } from "../../../types/nutrition";
import { BookmarkIcon, PlusIcon } from "../../shared/Icons";
import { DateNav } from "../../layout/DateNav";
import { CalorieRing } from "./CalorieRing";
import { EnergyBalanceCard } from "./EnergyBalanceCard";
import { MacroBars } from "./MacroBars";
import { MealList } from "./MealList";
import { RemainingBudget } from "./RemainingBudget";

interface DashboardProps {
  selectedDate: string;
  entries: LogEntry[];
  goal: DailyGoal;
  isNotTracked: boolean;
  deleteError?: string | null;
  onDismissDeleteError?: () => void;
  onDateChange: (dateKey: string) => void;
  onDeleteEntry: (id: string) => void;
  onEditEntry: (id: string) => void;
  onMarkNotTracked: () => Promise<void>;
  onUnmarkNotTracked: () => Promise<void>;
  onAddFood?: () => void;
  onOpenLibrary?: () => void;
}

export function Dashboard({
  selectedDate,
  entries,
  goal,
  isNotTracked,
  deleteError,
  onDismissDeleteError,
  onDateChange,
  onDeleteEntry,
  onEditEntry,
  onMarkNotTracked,
  onUnmarkNotTracked,
  onAddFood,
  onOpenLibrary,
}: DashboardProps) {
  const confirm = useConfirm();
  const summary = getDailySummary(entries, goal);
  const health = useHealthDay(selectedDate, true);
  const balance = dayEnergyBalance(summary.consumed.calories, health.day?.totalCalories, {
    loading: health.loading,
    garminDisconnected: health.garminDisconnected,
    loadError: health.loadError,
  });
  const title = isToday(selectedDate) ? "Today" : formatDayHeader(selectedDate);
  const future = isFutureDate(selectedDate);

  const handleToggleTracked = async () => {
    if (isNotTracked) {
      const ok = await confirm({
        title: "Include this day?",
        message: "This day will count toward week and month averages again.",
        confirmLabel: "Include day",
      });
      if (!ok) return;
      await onUnmarkNotTracked();
      return;
    }

    const ok = await confirm({
      title: "Exclude this day?",
      message: "This day will be left out of week and month averages. Logged food stays visible.",
      confirmLabel: "Exclude day",
    });
    if (!ok) return;
    await onMarkNotTracked();
  };

  return (
    <div className={PAGE_SHELL}>
      <DateNav
        label={title}
        sublabel={isToday(selectedDate) ? formatDayHeader(selectedDate) : "Nutrition"}
        onPrev={() => onDateChange(addDays(selectedDate, -1))}
        onNext={() => onDateChange(addDays(selectedDate, 1))}
        disableNext={isFutureDate(addDays(selectedDate, 1))}
        onJumpToday={() => onDateChange(toDateKey())}
        showToday={!isToday(selectedDate)}
      />

      {deleteError && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-4 py-3 text-sm text-[#ff7085]">
          <span>{deleteError}</span>
          {onDismissDeleteError && (
            <button
              type="button"
              onClick={onDismissDeleteError}
              className="shrink-0 font-bold text-[#ff7085] transition hover:text-white"
              aria-label="Dismiss"
            >
              ×
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Telemetry Column */}
        <div className="space-y-4 lg:col-span-5 xl:col-span-4">
          <div className="whoop-card-hero p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="whoop-eyebrow">Daily Calories</span>
              {isNotTracked ? (
                <span className="rounded border border-border-strong bg-surface-raised px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
                  Excluded
                </span>
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-whoop-teal">
                  Active
                </span>
              )}
            </div>

            <CalorieRing consumed={summary.consumed.calories} goal={summary.goal.calories} />

            {!future && (
              <div className="mt-5 flex justify-center border-t border-border pt-3.5">
                <button
                  type="button"
                  onClick={() => void handleToggleTracked()}
                  className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6b7380] transition hover:text-white"
                >
                  {isNotTracked ? "Include in averages" : "Exclude from averages"}
                </button>
              </div>
            )}
          </div>

          {/* Mobile-priority quick actions directly below hero gauge */}
          {(onAddFood || onOpenLibrary) && (
            <div className="grid grid-cols-2 gap-3 lg:hidden">
              {onAddFood && (
                <button type="button" onClick={onAddFood} className="whoop-btn-primary py-3.5">
                  <PlusIcon size={15} />
                  Add food
                </button>
              )}
              {onOpenLibrary && (
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="whoop-btn-secondary py-3.5"
                >
                  <BookmarkIcon size={15} />
                  Library
                </button>
              )}
            </div>
          )}

          <EnergyBalanceCard balance={balance} mode="day" />

          <div className="whoop-card p-4 sm:p-5">
            <MacroBars consumed={summary.consumed} goal={summary.goal} />
          </div>
        </div>

        {/* Right Action, Budget & Meal Log Column */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          {(onAddFood || onOpenLibrary) && (
            <div className="hidden grid-cols-2 gap-3 lg:grid">
              {onAddFood && (
                <button type="button" onClick={onAddFood} className="whoop-btn-primary py-3.5">
                  <PlusIcon size={15} />
                  Add food
                </button>
              )}
              {onOpenLibrary && (
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="whoop-btn-secondary py-3.5"
                >
                  <BookmarkIcon size={15} />
                  Library
                </button>
              )}
            </div>
          )}

          <RemainingBudget remaining={summary.remaining} />

          <MealList entries={entries} onDeleteEntry={onDeleteEntry} onEditEntry={onEditEntry} />
        </div>
      </div>
    </div>
  );
}
