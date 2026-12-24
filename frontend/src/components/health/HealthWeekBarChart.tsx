import type { ReactNode } from "react";
import {
  bandFromSleepScore,
  BAND_STYLES,
  styleForCeiling,
  styleForRatio,
} from "../../lib/healthColors";
import { isToday, weekdayShort } from "../../lib/dates";
import { isFutureDate } from "../../lib/logLabels";
import type { DailyHealth } from "../../types/health";

const SLEEP_BAR_FILL = "#7ba1bb";

interface HealthWeekBarChartProps {
  title: string;
  icon?: ReactNode;
  hint?: string;
  days: DailyHealth[];
  getValue: (day: DailyHealth) => number;
  getTarget?: (day: DailyHealth) => number;
  lowerIsBetter?: boolean;
  sleepDurationWithScorePip?: boolean;
  stackedCalories?: boolean;
  maxValue: number;
  goalLine?: number;
  formatBarLabel: (value: number) => string;
  onSelectDate: (dateKey: string) => void;
}

export function HealthWeekBarChart({
  title,
  icon,
  hint,
  days,
  getValue,
  getTarget,
  lowerIsBetter = false,
  sleepDurationWithScorePip = false,
  stackedCalories = false,
  maxValue,
  goalLine,
  formatBarLabel,
  onSelectDate,
}: HealthWeekBarChartProps) {
  const scaleMax = Math.max(maxValue, goalLine ?? 0, ...days.map(getValue), 1);

  function barFill(day: DailyHealth): string {
    if (sleepDurationWithScorePip) {
      return SLEEP_BAR_FILL;
    }
    const value = getValue(day);
    const target = getTarget?.(day);
    if (target === undefined || target <= 0) {
      return SLEEP_BAR_FILL;
    }
    if (lowerIsBetter) {
      return styleForCeiling(value, target).stroke;
    }
    return styleForRatio(value, target).stroke;
  }

  return (
    <div className="whoop-card flex flex-col justify-between overflow-visible p-5">
      <div className="mb-3 flex items-end justify-between gap-2">
        <p className="whoop-eyebrow flex items-center gap-2 text-white">
          {icon}
          {title}
        </p>
        {hint && (
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#6b7380]">
            {hint}
          </p>
        )}
      </div>

      <div className="relative z-10 flex h-52 items-end justify-between gap-2 pt-6">
        {goalLine !== undefined && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-whoop-teal/45"
            style={{ bottom: `calc(${(goalLine / scaleMax) * 100}% * 0.78 + 24px)` }}
          />
        )}
        {days.map((day) => {
          const value = getValue(day);
          const heightPct = (value / scaleMax) * 100;
          const future = isFutureDate(day.date);
          const barHeight = `${Math.max(heightPct, value > 0 ? 6 : 2)}%`;

          const partsTotal = Math.max(day.bmrCalories + day.activeCalories, 1);
          const restingPct = (day.bmrCalories / partsTotal) * 100;
          const activePct = (day.activeCalories / partsTotal) * 100;

          const scorePipColor =
            sleepDurationWithScorePip && day.sleepScore !== null
              ? BAND_STYLES[bandFromSleepScore(day.sleepScore)].stroke
              : null;

          const hoverLabel =
            value > 0
              ? sleepDurationWithScorePip && day.sleepScore !== null
                ? `${formatBarLabel(value)} · ${day.sleepScore}%`
                : formatBarLabel(value)
              : "—";

          const barBody = stackedCalories ? (
            <div
              className={`mx-auto flex w-full max-w-[34px] flex-col justify-end overflow-hidden rounded-t-sm transition group-hover:brightness-110 ${
                isToday(day.date) ? "ring-1 ring-white/70" : ""
              }`}
              style={{ height: barHeight }}
            >
              {future || value <= 0 ? (
                <div className="h-full w-full bg-[#191d24]" />
              ) : (
                <>
                  <div
                    className="w-full bg-whoop-teal"
                    style={{ height: `${activePct}%` }}
                    title="Active"
                  />
                  <div
                    className="w-full bg-whoop-blue"
                    style={{ height: `${restingPct}%` }}
                    title="Resting"
                  />
                </>
              )}
            </div>
          ) : (
            <div
              className={`mx-auto w-full max-w-[34px] rounded-t-sm transition group-hover:brightness-110 ${
                isToday(day.date) ? "ring-1 ring-white/70" : ""
              }`}
              style={{
                height: barHeight,
                backgroundColor: future ? "#191d24" : barFill(day),
              }}
            />
          );

          const bar = (
            <>
              <div className="relative w-full">
                <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded border border-border-strong bg-[#0d1015] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white opacity-0 shadow-lg transition group-hover:opacity-100">
                  {hoverLabel}
                </span>
                <div className="relative flex h-36 w-full items-end justify-center">{barBody}</div>
              </div>
              {sleepDurationWithScorePip && (
                <span
                  className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: future
                      ? "#2a303a"
                      : (scorePipColor ?? "#2a303a"),
                  }}
                  title={day.sleepScore !== null ? `Score ${day.sleepScore}` : "No score"}
                  aria-hidden
                />
              )}
              <span
                className={`text-[10px] font-bold uppercase tracking-[0.12em] ${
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
                className="flex min-w-0 flex-1 flex-col items-center gap-1.5 opacity-60"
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
              className="group relative z-10 flex min-w-0 flex-1 flex-col items-center gap-1.5 hover:z-20"
            >
              {bar}
            </button>
          );
        })}
      </div>
    </div>
  );
}
