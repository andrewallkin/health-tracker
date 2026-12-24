import { useEffect, useMemo, useState } from "react";
import { useHealthWeek } from "../../../hooks/useHealthData";
import { aggregateWeek, calorieHeatLevel, groupEntriesByDate } from "../../../lib/aggregates";
import { fetchDayStatusesInRange, fetchEntriesInRange } from "../../../lib/api";
import {
  addWeeks,
  formatWeekRange,
  getWeekRange,
  isToday,
  weekdayShort,
} from "../../../lib/dates";
import { rangeEnergyBalance } from "../../../lib/energyBalance";
import { PAGE_SHELL } from "../../../lib/layout";
import { isFutureDate } from "../../../lib/logLabels";
import type { DailyGoal, LogEntry } from "../../../types/nutrition";
import { DateNav } from "../../layout/DateNav";
import { EnergyBalanceCard } from "./EnergyBalanceCard";

interface WeekViewProps {
  anchorDate: string;
  goal: DailyGoal;
  entriesVersion: number;
  onAnchorChange: (dateKey: string) => void;
  onSelectDate: (dateKey: string) => void;
}

export function WeekView({
  anchorDate,
  goal,
  entriesVersion,
  onAnchorChange,
  onSelectDate,
}: WeekViewProps) {
  const { start, end, dates } = getWeekRange(anchorDate);
  const fetchKey = `${start}:${end}:${entriesVersion}`;
  const [entriesByDate, setEntriesByDate] = useState<Map<string, LogEntry[]>>(new Map());
  const [notTrackedDates, setNotTrackedDates] = useState<Set<string>>(new Set());
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== fetchKey;

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchEntriesInRange(start, end), fetchDayStatusesInRange(start, end)])
      .then(([entries, statuses]) => {
        if (!cancelled) {
          setEntriesByDate(groupEntriesByDate(entries));
          setNotTrackedDates(new Set(statuses.map((s) => s.statusDate)));
          setLoadedKey(fetchKey);
        }
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [fetchKey, start, end]);

  const summary = useMemo(
    () => aggregateWeek(dates, goal, entriesByDate, notTrackedDates),
    [dates, goal, entriesByDate, notTrackedDates],
  );
  const health = useHealthWeek(anchorDate, true);
  const burnByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of health.days) {
      map.set(d.date, d.totalCalories);
    }
    return map;
  }, [health.days]);
  const balance = useMemo(
    () =>
      rangeEnergyBalance(summary.days, burnByDate, {
        loading: health.loading,
        garminDisconnected: health.garminDisconnected,
        loadError: health.loadError,
      }),
    [summary.days, burnByDate, health.loading, health.garminDisconnected, health.loadError],
  );
  const maxCalories = Math.max(
    goal.calories,
    ...summary.days.filter((d) => d.countsInAverages).map((d) => d.consumed.calories),
    1,
  );

  return (
    <div className={PAGE_SHELL}>
      <DateNav
        label={formatWeekRange(start, end)}
        sublabel="Weekly nutrition"
        onPrev={() => onAnchorChange(addWeeks(anchorDate, -1))}
        onNext={() => onAnchorChange(addWeeks(anchorDate, 1))}
      />

      {loading ? (
        <div className="whoop-card px-6 py-16 text-center">
          <p className="whoop-eyebrow">Loading weekly telemetry…</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="whoop-card p-4 sm:p-5 lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="whoop-eyebrow">7-Day Averages</h2>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums text-[#8e96a3]">
                  {summary.daysOnTarget} / {summary.daysLogged} on target
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <Stat
                  label="Avg kcal"
                  value={summary.averages.calories.toLocaleString()}
                  accent="text-whoop-teal"
                />
                <Stat
                  label="Avg protein"
                  value={`${summary.averages.protein}g`}
                  accent="text-protein"
                />
                <Stat
                  label="Avg carbs"
                  value={`${summary.averages.carbs}g`}
                  accent="text-carbs"
                />
                <Stat
                  label="Avg fat"
                  value={`${summary.averages.fat}g`}
                  accent="text-fat"
                />
              </div>
            </div>

            <div className="lg:col-span-5">
              <EnergyBalanceCard balance={balance} mode="average" />
            </div>
          </div>

          <div className="whoop-card p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="whoop-eyebrow">Daily Calories</h2>
                <p className="mt-1 text-xs text-[#6b7380]">
                  Target line: {goal.calories.toLocaleString()} kcal · Tap any day to open
                </p>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-whoop-green" /> Under
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-whoop-yellow" /> Near
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-whoop-red" /> Over
                </span>
              </div>
            </div>

            <div className="relative flex h-56 items-end justify-between gap-2 sm:h-64 sm:gap-3">
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-whoop-teal/50"
                style={{ bottom: `calc(${(goal.calories / maxCalories) * 100}% * 0.78 + 26px)` }}
              />
              {summary.days.map((day) => {
                const future = isFutureDate(day.date);
                const heightPct =
                  day.countsInAverages && day.consumed.calories > 0
                    ? (day.consumed.calories / maxCalories) * 100
                    : 0;
                const heat = day.notTracked
                  ? "none"
                  : calorieHeatLevel(day.consumed.calories, goal.calories);
                const barColor = future
                  ? "bg-[#191d24]"
                  : day.notTracked
                    ? "bg-[#2a303a]"
                    : heat === "none"
                      ? "bg-[#232830]"
                      : heat === "under"
                        ? "bg-whoop-green/85"
                        : heat === "near"
                          ? "bg-whoop-yellow/85"
                          : "bg-whoop-red/85";

                const calorieLabel = day.notTracked
                  ? "N/T"
                  : day.consumed.calories > 0
                    ? day.consumed.calories.toLocaleString()
                    : "—";

                const bar = (
                  <>
                    <span
                      className={`text-[11px] font-bold tabular-nums text-[#b4bcc8] ${
                        day.notTracked && !future
                          ? "opacity-100"
                          : "opacity-75 transition group-hover:opacity-100"
                      }`}
                    >
                      {calorieLabel}
                    </span>
                    <div className="relative flex h-40 w-full items-end justify-center sm:h-48">
                      <div
                        className={`mx-auto w-full max-w-[44px] rounded-t-sm transition group-hover:brightness-110 ${barColor} ${
                          isToday(day.date) ? "ring-1 ring-white/70" : ""
                        }`}
                        style={{
                          height: `${Math.max(heightPct, day.countsInAverages ? 5 : 2)}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-bold uppercase tracking-[0.12em] ${
                        isToday(day.date)
                          ? "text-whoop-teal"
                          : future
                            ? "text-[#5c6573]"
                            : "text-[#8e96a3]"
                      }`}
                    >
                      {weekdayShort(day.date)}
                    </span>
                  </>
                );

                if (future) {
                  return (
                    <div
                      key={day.date}
                      className="flex min-w-0 flex-1 flex-col items-center gap-2 opacity-60"
                      aria-hidden
                    >
                      {bar}
                    </div>
                  );
                }

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onSelectDate(day.date)}
                    className="group flex min-w-0 flex-1 flex-col items-center gap-2"
                  >
                    {bar}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string | number; accent: string }) {
  return (
    <div className="whoop-tile px-3 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8e96a3]">{label}</p>
      <p className={`whoop-metric mt-2 text-2xl font-bold leading-none ${accent}`}>{value}</p>
    </div>
  );
}
