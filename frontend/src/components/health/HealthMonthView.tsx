import type { ReactNode } from "react";
import { ACTIVITY_TYPE_LABELS } from "../../data/mockHealth";
import { aggregateHealthMonth } from "../../lib/healthAggregates";
import { useHealthMonth } from "../../hooks/useHealthData";
import {
  addMonths,
  formatMonthYear,
  isSameMonth,
  monthFromDateKey,
} from "../../lib/dates";
import { formatHoursAsHm, formatMinutesAsHm } from "../../lib/formatDuration";
import { bandFromRatio, bandFromSleepScore, BAND_STYLES } from "../../lib/healthColors";
import { PAGE_SHELL } from "../../lib/layout";
import type { ActivityType } from "../../types/health";
import {
  ActivityPulseIcon,
  ActivityTypeIcon,
  FlameIcon,
  FootstepsIcon,
  HeartIcon,
  MoonIcon,
  WaveformIcon,
} from "../shared/Icons";
import { DateNav } from "../layout/DateNav";
import { ProgressRing } from "./ProgressRing";

interface HealthMonthViewProps {
  anchorDate: string;
  onAnchorChange: (dateKey: string) => void;
  onSelectDate: (dateKey: string) => void;
}

export function HealthMonthView({
  anchorDate,
  onAnchorChange,
}: HealthMonthViewProps) {
  const { year, month } = monthFromDateKey(anchorDate);
  const { days, errors, loading, loadError, garminDisconnected } = useHealthMonth(anchorDate, true);
  const summary = aggregateHealthMonth(anchorDate, days);
  const stepGoal =
    summary.days.find((d) => isSameMonth(d.date, year, month) && d.steps > 0)?.stepGoal ?? 7000;
  const caloriesParts = Math.max(summary.avgBmrCalories + summary.avgActiveCalories, 1);
  const restingPct = (summary.avgBmrCalories / caloriesParts) * 100;
  const activePct = (summary.avgActiveCalories / caloriesParts) * 100;

  const topActivities = (Object.entries(summary.activityByType) as [ActivityType, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className={PAGE_SHELL}>
      <DateNav
        label={formatMonthYear(year, month)}
        sublabel="Monthly biometrics"
        onPrev={() => onAnchorChange(addMonths(anchorDate, -1))}
        onNext={() => onAnchorChange(addMonths(anchorDate, 1))}
      />

      {errors.length > 0 && (
        <p className="mb-4 rounded-lg border border-whoop-yellow/30 bg-whoop-yellow/10 px-4 py-2.5 text-xs font-medium text-whoop-yellow">
          {errors.map((entry) => entry.message).join(" · ")}
        </p>
      )}

      {loading ? (
        <EmptyBanner message="Loading monthly biometrics…" />
      ) : garminDisconnected ? (
        <EmptyBanner message="Connect Garmin in Settings" />
      ) : loadError ? (
        <EmptyBanner message={loadError} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StepsAvgCard
              steps={summary.avgSteps}
              stepGoal={stepGoal}
              daysAtGoal={summary.stepGoalDays}
              totalSteps={summary.totalSteps}
            />
            <SleepAvgCard
              sleepHours={summary.avgSleepHours}
              sleepScore={summary.avgSleepScore}
            />
            <div className="whoop-card-hero flex h-full flex-col justify-between p-5 sm:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-2">
                <FlameIcon size={15} className="text-whoop-blue" />
                <p className="whoop-eyebrow text-whoop-blue">Avg Energy Burn</p>
              </div>
              <div className="my-5">
                <p className="whoop-metric text-5xl font-extrabold leading-none text-white">
                  {summary.avgTotalCalories > 0
                    ? summary.avgTotalCalories.toLocaleString()
                    : "—"}
                  {summary.avgTotalCalories > 0 && (
                    <span className="ml-2 font-sans text-sm font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
                      kcal
                    </span>
                  )}
                </p>
                <div className="mt-5 flex h-2.5 overflow-hidden rounded-sm bg-[#1f242c]">
                  <div
                    className="h-full bg-whoop-blue transition-all duration-500"
                    style={{ width: `${restingPct}%` }}
                  />
                  <div
                    className="h-full bg-whoop-teal transition-all duration-500"
                    style={{ width: `${activePct}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-whoop-blue" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8e96a3]">
                      Resting
                    </p>
                  </div>
                  <p className="whoop-metric mt-1.5 text-2xl font-bold leading-none text-white">
                    {summary.avgBmrCalories > 0 ? summary.avgBmrCalories.toLocaleString() : "—"}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-whoop-teal" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8e96a3]">
                      Active
                    </p>
                  </div>
                  <p className="whoop-metric mt-1.5 text-2xl font-bold leading-none text-white">
                    {summary.avgActiveCalories > 0
                      ? summary.avgActiveCalories.toLocaleString()
                      : "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            <div className="whoop-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 sm:p-5 lg:col-span-5 lg:grid-cols-1">
              <MiniStat
                icon={<HeartIcon size={15} />}
                label="Avg Resting HR"
                value={summary.avgRestingHr !== null ? String(summary.avgRestingHr) : "—"}
                unit={summary.avgRestingHr !== null ? "bpm" : undefined}
                accent="text-[#ff4d67]"
              />
              <MiniStat
                icon={<WaveformIcon size={15} />}
                label="Avg HRV"
                value={summary.avgHrv !== null ? String(summary.avgHrv) : "—"}
                unit={summary.avgHrv !== null ? "ms" : undefined}
                accent="text-whoop-teal"
              />
              <MiniStat
                icon={<ActivityPulseIcon size={15} />}
                label="Workouts"
                value={
                  summary.totalActivities > 0
                    ? `${summary.totalActivities} · ${formatMinutesAsHm(summary.totalWorkoutMin)}`
                    : "—"
                }
                accent="text-whoop-blue"
              />
            </div>

            {topActivities.length > 0 && (
              <div className="whoop-card p-5 lg:col-span-7">
                <div className="mb-4 flex items-center justify-between">
                  <p className="whoop-eyebrow">Activity Breakdown</p>
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums text-[#6b7380]">
                    {summary.totalActivities} sessions
                  </span>
                </div>
                <div className="space-y-3.5">
                  {topActivities.map(([type, count]) => {
                    const pct = Math.round((count / summary.totalActivities) * 100);
                    return (
                      <div key={type} className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-whoop-blue/30 bg-whoop-blue/10 text-whoop-blue">
                          <ActivityTypeIcon type={type} size={15} />
                        </span>
                        <span className="w-24 shrink-0 text-xs font-bold uppercase tracking-[0.1em] text-[#d5dae2]">
                          {ACTIVITY_TYPE_LABELS[type]}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-sm bg-[#1f242c]">
                          <div
                            className="h-full bg-whoop-blue transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-14 shrink-0 text-right text-xs font-bold tabular-nums text-white">
                          {count} <span className="text-[#6b7380]">({pct}%)</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyBanner({ message }: { message: string }) {
  return (
    <div className="whoop-card border-dashed px-6 py-16 text-center">
      <p className="whoop-eyebrow">{message}</p>
    </div>
  );
}

function StepsAvgCard({
  steps,
  stepGoal,
  daysAtGoal,
  totalSteps,
}: {
  steps: number;
  stepGoal: number;
  daysAtGoal: number;
  totalSteps: number;
}) {
  const band = BAND_STYLES[bandFromRatio(steps, stepGoal)];
  const progress = stepGoal > 0 ? Math.min(steps / stepGoal, 1) : 0;

  return (
    <div className="whoop-card-hero flex h-full flex-col justify-between p-5">
      <div className="flex items-center gap-2">
        <FootstepsIcon size={15} className="text-whoop-teal" />
        <p className="whoop-eyebrow">Avg Steps</p>
      </div>
      <div className="my-4 flex flex-1 flex-col items-center justify-center">
        {steps > 0 ? (
          <ProgressRing progress={progress} stroke={band.stroke} size={128} strokeWidth={10}>
            <div className="text-center">
              <p className="whoop-metric text-3xl font-extrabold leading-none text-white">
                {steps.toLocaleString()}
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
                Daily Avg
              </p>
            </div>
          </ProgressRing>
        ) : (
          <div className="flex h-32 w-32 items-center justify-center rounded-full border border-border bg-surface-raised">
            <span className="text-[#58606e]">—</span>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
        <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#6b7380]">
          Month Total
        </span>
        <span className="font-bold tabular-nums text-[#b4bcc8]">
          {totalSteps > 0
            ? `${(totalSteps / 1000).toFixed(0)}k steps`
            : daysAtGoal > 0
              ? `${daysAtGoal}d at goal`
              : `Goal ${stepGoal.toLocaleString()}`}
        </span>
      </div>
    </div>
  );
}

function SleepAvgCard({
  sleepHours,
  sleepScore,
}: {
  sleepHours: number;
  sleepScore: number | null;
}) {
  const scoreProgress = sleepScore !== null ? Math.min(sleepScore / 100, 1) : 0;
  const scoreStroke =
    sleepScore !== null ? BAND_STYLES[bandFromSleepScore(sleepScore)].stroke : "#7ba1bb";

  return (
    <div className="whoop-card-hero flex h-full flex-col justify-between p-5">
      <div className="flex items-center gap-2">
        <MoonIcon size={15} className="text-whoop-sleep" />
        <p className="whoop-eyebrow text-whoop-sleep">Avg Sleep</p>
      </div>
      <div className="my-4 flex flex-1 flex-col items-center justify-center">
        {sleepScore !== null ? (
          <ProgressRing progress={scoreProgress} stroke={scoreStroke} size={128} strokeWidth={10}>
            <div className="text-center">
              <p className="whoop-metric text-4xl font-extrabold leading-none text-white">
                {sleepScore}
                <span className="text-lg font-bold text-[#8e96a3]">%</span>
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
                Avg Score
              </p>
            </div>
          </ProgressRing>
        ) : (
          <div className="flex h-32 w-32 items-center justify-center rounded-full border border-border bg-surface-raised">
            <span className="text-[#58606e]">—</span>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-border pt-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#6b7380]">
          Avg Duration
        </span>
        <span className="whoop-metric text-xl font-bold leading-none text-white">
          {sleepHours > 0 ? formatHoursAsHm(sleepHours) : "—"}
        </span>
      </div>
    </div>
  );
}

function MiniStat({
  icon,
  label,
  value,
  unit,
  accent,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  accent: string;
}) {
  return (
    <div className="whoop-tile px-4 py-3.5">
      <div className="flex items-center gap-2">
        <span className={accent}>{icon}</span>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
          {label}
        </p>
      </div>
      <p className="whoop-metric mt-2 text-3xl font-bold leading-none text-white">
        {value}
        {unit && (
          <span className="ml-1 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[#6b7380]">
            {unit}
          </span>
        )}
      </p>
    </div>
  );
}
