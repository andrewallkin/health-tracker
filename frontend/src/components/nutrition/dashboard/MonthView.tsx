import { useEffect, useMemo, useState } from "react";
import { useHealthMonth } from "../../../hooks/useHealthData";
import { aggregateMonth, calorieHeatLevel, groupEntriesByDate } from "../../../lib/aggregates";
import { fetchDayStatusesInRange, fetchEntriesInRange } from "../../../lib/api";
import {
  addMonths,
  formatMonthYear,
  getMonthGrid,
  isSameMonth,
  isToday,
  monthFromDateKey,
  parseDateKey,
} from "../../../lib/dates";
import { rangeEnergyBalance } from "../../../lib/energyBalance";
import { PAGE_SHELL } from "../../../lib/layout";
import { isFutureDate } from "../../../lib/logLabels";
import type { DailyGoal, LogEntry } from "../../../types/nutrition";
import { DateNav } from "../../layout/DateNav";
import { EnergyBalanceCard } from "./EnergyBalanceCard";

interface MonthViewProps {
  anchorDate: string;
  goal: DailyGoal;
  entriesVersion: number;
  onAnchorChange: (dateKey: string) => void;
  onSelectDate: (dateKey: string) => void;
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthView({
  anchorDate,
  goal,
  entriesVersion,
  onAnchorChange,
  onSelectDate,
}: MonthViewProps) {
  const { year, month } = monthFromDateKey(anchorDate);
  const gridDates = getMonthGrid(year, month);
  const rangeStart = gridDates[0];
  const rangeEnd = gridDates[gridDates.length - 1];
  const fetchKey = `${rangeStart}:${rangeEnd}:${entriesVersion}`;
  const [entriesByDate, setEntriesByDate] = useState<Map<string, LogEntry[]>>(new Map());
  const [notTrackedDates, setNotTrackedDates] = useState<Set<string>>(new Set());
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== fetchKey;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchEntriesInRange(rangeStart, rangeEnd),
      fetchDayStatusesInRange(rangeStart, rangeEnd),
    ])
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
  }, [fetchKey, rangeStart, rangeEnd]);

  const summary = useMemo(
    () => aggregateMonth(year, month, goal, entriesByDate, notTrackedDates),
    [year, month, goal, entriesByDate, notTrackedDates],
  );
  const health = useHealthMonth(anchorDate, true);
  const burnByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of health.days) {
      map.set(d.date, d.totalCalories);
    }
    return map;
  }, [health.days]);
  const inMonthDays = useMemo(
    () => summary.days.filter((d) => isSameMonth(d.date, year, month)),
    [summary.days, year, month],
  );
  const balance = useMemo(
    () =>
      rangeEnergyBalance(inMonthDays, burnByDate, {
        loading: health.loading,
        garminDisconnected: health.garminDisconnected,
        loadError: health.loadError,
      }),
    [inMonthDays, burnByDate, health.loading, health.garminDisconnected, health.loadError],
  );

  return (
    <div className={PAGE_SHELL}>
      <DateNav
        label={formatMonthYear(year, month)}
        sublabel="Monthly nutrition"
        onPrev={() => onAnchorChange(addMonths(anchorDate, -1))}
        onNext={() => onAnchorChange(addMonths(anchorDate, 1))}
      />

      {loading ? (
        <div className="whoop-card px-6 py-16 text-center">
          <p className="whoop-eyebrow">Loading monthly telemetry…</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="whoop-card p-4 sm:p-5 lg:col-span-7">
              <h2 className="whoop-eyebrow mb-3">Monthly Summary</h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <StatCard label="Days logged" value={String(summary.daysLogged)} />
                <StatCard
                  label="On target"
                  value={String(summary.daysOnTarget)}
                  accent="text-whoop-green"
                />
                <StatCard
                  label="Avg kcal"
                  value={summary.averages.calories.toLocaleString()}
                  accent="text-whoop-teal"
                />
                <StatCard
                  label="Total kcal"
                  value={summary.totals.calories.toLocaleString()}
                />
              </div>
            </div>

            <div className="lg:col-span-5">
              <EnergyBalanceCard balance={balance} mode="average" />
            </div>
          </div>

          <div className="whoop-card p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="whoop-eyebrow">Daily Adherence Map</h2>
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

            <div className="mb-2 grid grid-cols-7 gap-1.5 sm:gap-2">
              {WEEKDAY_LABELS.map((label) => (
                <div
                  key={label}
                  className="py-1 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b7380]"
                >
                  {label}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {summary.days.map((day) => {
                const inMonth = isSameMonth(day.date, year, month);
                const future = isFutureDate(day.date);
                const today = isToday(day.date);
                const heat = day.notTracked
                  ? "none"
                  : calorieHeatLevel(day.consumed.calories, goal.calories);

                return (
                  <button
                    key={day.date}
                    type="button"
                    disabled={!inMonth || future}
                    onClick={() => onSelectDate(day.date)}
                    className={[
                      "flex aspect-square flex-col items-center justify-center rounded-lg border text-sm transition sm:aspect-[4/3] lg:h-20 lg:aspect-auto",
                      !inMonth && "invisible",
                      inMonth && !future && "hover:border-border-strong hover:brightness-110",
                      today && "ring-1 ring-whoop-teal",
                      heat === "none" &&
                        inMonth &&
                        "border-white/[0.06] bg-surface-raised/60 text-[#6b7380]",
                      heat === "under" &&
                        "border-whoop-green/30 bg-whoop-green/10 text-whoop-green",
                      heat === "near" &&
                        "border-whoop-yellow/30 bg-whoop-yellow/10 text-whoop-yellow",
                      heat === "over" &&
                        "border-whoop-red/35 bg-whoop-red/10 text-[#ff4d67]",
                      day.notTracked &&
                        inMonth &&
                        !future &&
                        "border-border bg-[#191d24] text-[#6b7380]",
                      future && "cursor-not-allowed opacity-55",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <span className="text-xs font-bold tabular-nums sm:text-sm">
                      {parseDateKey(day.date).getDate()}
                    </span>
                    {day.notTracked && inMonth && !future ? (
                      <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider opacity-80">
                        N/T
                      </span>
                    ) : (
                      day.countsInAverages && (
                        <span className="mt-0.5 text-[10px] font-bold tabular-nums opacity-90 sm:text-xs">
                          {day.consumed.calories}
                        </span>
                      )
                    )}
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

function StatCard({
  label,
  value,
  accent = "text-white",
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="whoop-tile px-3 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8e96a3]">{label}</p>
      <p className={`whoop-metric mt-2 text-2xl font-bold leading-none ${accent}`}>{value}</p>
    </div>
  );
}
