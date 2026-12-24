import { useState, type ReactNode } from "react";
import { HRV_STATUS_LABELS, hrvStatusAccent } from "../../data/mockHealth";
import { formatHoursAsHm } from "../../lib/formatDuration";
import { formatPaceSecPerKm } from "../../lib/formatPace";
import { bandFromRatio, bandFromSleepScore, BAND_STYLES } from "../../lib/healthColors";
import { useHealthDay } from "../../hooks/useHealthData";
import { addDays, formatDayHeader, isToday, toDateKey } from "../../lib/dates";
import { PAGE_SHELL } from "../../lib/layout";
import { isFutureDate } from "../../lib/logLabels";
import type { DailyHealth, LactateThreshold } from "../../types/health";
import {
  ActivityPulseIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarIcon,
  ChevronRightIcon,
  FlameIcon,
  FootstepsIcon,
  HeartIcon,
  MoonIcon,
  StatusDotIcon,
  TargetIcon,
  TrendUpIcon,
  WaveformIcon,
} from "../shared/Icons";
import { DateNav } from "../layout/DateNav";
import { HealthActivityList } from "./HealthActivityList";
import { HealthDetailModal, type HealthDetailRow } from "./HealthDetailModal";
import { ProgressRing } from "./ProgressRing";

type DetailKind = "sleep" | "hr" | "hrv";

interface HealthDayViewProps {
  selectedDate: string;
  onDateChange: (dateKey: string) => void;
}

export function HealthDayView({ selectedDate, onDateChange }: HealthDayViewProps) {
  const future = isFutureDate(selectedDate);
  const { day, errors, loading, loadError, garminDisconnected } = useHealthDay(
    selectedDate,
    !future,
  );
  const title = isToday(selectedDate) ? "Today" : formatDayHeader(selectedDate);
  const [detail, setDetail] = useState<DetailKind | null>(null);

  const hrvAccent = day ? hrvStatusAccent(day.hrvStatus) : "text-[#8e96a3]";
  const activeDetail = detail && day ? detailMeta(detail, day) : null;

  return (
    <div className={PAGE_SHELL}>
      <DateNav
        label={title}
        sublabel={isToday(selectedDate) ? formatDayHeader(selectedDate) : "Biometrics & Strain"}
        onPrev={() => onDateChange(addDays(selectedDate, -1))}
        onNext={() => onDateChange(addDays(selectedDate, 1))}
        onJumpToday={() => onDateChange(toDateKey())}
        showToday={!isToday(selectedDate)}
        disableNext={future}
      />

      {errors.length > 0 && (
        <p className="mb-4 rounded-lg border border-whoop-yellow/30 bg-whoop-yellow/10 px-4 py-2.5 text-xs font-medium text-whoop-yellow">
          {errors.map((entry) => entry.message).join(" · ")}
        </p>
      )}

      {future ? (
        <EmptyBanner message="No biometric data for future dates" />
      ) : loading ? (
        <EmptyBanner message="Loading biometric telemetry…" />
      ) : garminDisconnected ? (
        <EmptyBanner message="Connect Garmin in Settings to stream activity & recovery telemetry" />
      ) : loadError ? (
        <EmptyBanner message={loadError} />
      ) : !day ? (
        <EmptyBanner message="No biometric data recorded for this date" />
      ) : (
        <div className="space-y-5">
          {/* WHOOP 3-Pillar Hero Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StepsCard steps={day.steps} stepGoal={day.stepGoal} />
            <SleepCard
              sleepHours={day.sleepHours}
              sleepScore={day.sleepScore}
              onClick={() => setDetail("sleep")}
            />
            <div className="sm:col-span-2 lg:col-span-1">
              <CaloriesCard
                totalCalories={day.totalCalories}
                activeCalories={day.activeCalories}
                bmrCalories={day.bmrCalories}
              />
            </div>
          </div>

          {/* Lower Cockpit: Biometrics + Activities */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-5">
              <div className="grid grid-cols-2 gap-3.5">
                <MetricCard
                  icon={<HeartIcon size={15} />}
                  label="Resting HR"
                  value={`${day.restingHr}`}
                  unit="bpm"
                  detail={`7d avg ${day.avgRestingHr7d} bpm`}
                  accent="text-[#ff4d67]"
                  onClick={() => setDetail("hr")}
                />
                <MetricCard
                  icon={<WaveformIcon size={15} />}
                  label="HRV"
                  value={day.hrv !== null ? `${day.hrv}` : "—"}
                  unit={day.hrv !== null ? "ms" : ""}
                  detail={HRV_STATUS_LABELS[day.hrvStatus]}
                  accent={hrvAccent}
                  onClick={() => setDetail("hrv")}
                />
              </div>

              {day.lactateThreshold ? (
                <LactateThresholdCard threshold={day.lactateThreshold} />
              ) : null}
            </div>

            <section className="whoop-card p-4 sm:p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="whoop-eyebrow flex items-center gap-2">
                  <ActivityPulseIcon size={14} className="text-whoop-blue" />
                  Recorded Activities
                </h2>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums text-[#6b7380]">
                  {day.activities.length} logged
                </span>
              </div>
              <HealthActivityList activities={day.activities} />
            </section>
          </div>

          {activeDetail && detail && (
            <HealthDetailModal
              icon={activeDetail.icon}
              title={activeDetail.title}
              accent={activeDetail.accent}
              rows={detailRows(detail, day)}
              onClose={() => setDetail(null)}
            />
          )}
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

function detailMeta(
  kind: DetailKind,
  day: DailyHealth,
): { icon: ReactNode; title: string; accent: string } {
  if (kind === "sleep") {
    return { icon: <MoonIcon size={18} />, title: "Sleep Stages", accent: "text-whoop-sleep" };
  }
  if (kind === "hr") {
    return { icon: <HeartIcon size={18} />, title: "Heart Rate", accent: "text-[#ff4d67]" };
  }
  return {
    icon: <WaveformIcon size={18} />,
    title: "Heart Rate Variability",
    accent: hrvStatusAccent(day.hrvStatus),
  };
}

function detailRows(kind: DetailKind, day: DailyHealth): HealthDetailRow[] {
  if (kind === "sleep") {
    return [
      {
        icon: <MoonIcon size={15} />,
        label: "Deep Sleep",
        value: formatHoursAsHm(day.deepSleepHours),
        accent: "text-[#5b8cff]",
      },
      {
        icon: <WaveformIcon size={15} />,
        label: "REM Sleep",
        value: formatHoursAsHm(day.remSleepHours),
        accent: "text-[#b088ff]",
      },
      {
        icon: <MoonIcon size={15} />,
        label: "Light Sleep",
        value: formatHoursAsHm(day.lightSleepHours),
        accent: "text-whoop-sleep",
      },
      {
        icon: <HeartIcon size={15} />,
        label: "Sleep Avg HR",
        value: `${day.sleepAvgHr} bpm`,
        accent: "text-[#ff4d67]",
      },
    ];
  }
  if (kind === "hr") {
    return [
      {
        icon: <HeartIcon size={15} />,
        label: "Resting",
        value: `${day.restingHr} bpm`,
        accent: "text-[#ff4d67]",
      },
      {
        icon: <ArrowDownIcon size={15} />,
        label: "Minimum",
        value: `${day.minHr} bpm`,
        accent: "text-whoop-teal",
      },
      {
        icon: <ArrowUpIcon size={15} />,
        label: "Maximum",
        value: `${day.maxHr} bpm`,
        accent: "text-whoop-yellow",
      },
      {
        icon: <CalendarIcon size={15} />,
        label: "7-Day Avg Resting",
        value: `${day.avgRestingHr7d} bpm`,
        accent: "text-whoop-blue",
      },
      {
        icon: <MoonIcon size={15} />,
        label: "Sleep Average",
        value: `${day.sleepAvgHr} bpm`,
        accent: "text-whoop-sleep",
      },
    ];
  }

  const statusAccent = hrvStatusAccent(day.hrvStatus);

  return [
    {
      icon: <MoonIcon size={15} />,
      label: "Last Night",
      value: day.hrv !== null ? `${day.hrv} ms` : "—",
      accent: statusAccent,
    },
    {
      icon: <StatusDotIcon status={day.hrvStatus} size={15} />,
      label: "Status",
      value: HRV_STATUS_LABELS[day.hrvStatus],
      accent: statusAccent,
    },
    {
      icon: <TrendUpIcon size={15} />,
      label: "7-Day Moving Avg",
      value: day.hrvWeeklyAvg !== null ? `${day.hrvWeeklyAvg} ms` : "—",
      accent: "text-whoop-blue",
    },
  ];
}

function LactateThresholdCard({ threshold }: { threshold: LactateThreshold }) {
  const pace =
    threshold.paceSecPerKm !== null ? formatPaceSecPerKm(threshold.paceSecPerKm) : null;
  const hr = threshold.heartRate !== null ? `${threshold.heartRate} bpm` : null;
  if (!pace && !hr) {
    return null;
  }
  const power =
    threshold.powerWatts !== null && threshold.powerWkg !== null
      ? `${threshold.powerWatts} W · ${threshold.powerWkg.toFixed(2)} W/kg`
      : threshold.powerWatts !== null
        ? `${threshold.powerWatts} W`
        : null;

  return (
    <div className="whoop-card p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <TargetIcon size={15} className="text-whoop-teal" />
        <p className="whoop-eyebrow text-whoop-teal">Lactate Threshold</p>
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <div className="whoop-tile px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#ff4d67]">
            Heart Rate
          </p>
          <p className="whoop-metric mt-1.5 text-2xl font-bold leading-none text-white">
            {hr ?? "—"}
          </p>
        </div>
        <div className="whoop-tile px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-whoop-blue">
            Threshold Pace
          </p>
          <p className="whoop-metric mt-1.5 text-2xl font-bold leading-none text-white">
            {pace ?? "—"}
          </p>
        </div>
      </div>
      {power ? (
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.1em] tabular-nums text-[#8e96a3]">
          Power · {power}
        </p>
      ) : null}
    </div>
  );
}

function CaloriesCard({
  totalCalories,
  activeCalories,
  bmrCalories,
}: {
  totalCalories: number;
  activeCalories: number;
  bmrCalories: number;
}) {
  const partsTotal = Math.max(bmrCalories + activeCalories, 1);
  const restingPct = (bmrCalories / partsTotal) * 100;
  const activePct = (activeCalories / partsTotal) * 100;

  return (
    <div className="whoop-card-hero flex h-full flex-col justify-between p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlameIcon size={15} className="text-whoop-blue" />
          <p className="whoop-eyebrow text-whoop-blue">Energy Expenditure</p>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b7380]">
          Total
        </span>
      </div>

      <div className="my-5">
        <p className="whoop-metric text-5xl font-extrabold leading-none text-white">
          {totalCalories.toLocaleString()}
          <span className="ml-2 font-sans text-sm font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
            kcal
          </span>
        </p>

        <div className="mt-5 flex h-2.5 overflow-hidden rounded-sm bg-[#1f242c]">
          <div
            className="h-full bg-whoop-blue transition-all duration-500"
            style={{ width: `${restingPct}%` }}
            title="Resting"
          />
          <div
            className="h-full bg-whoop-teal transition-all duration-500"
            style={{ width: `${activePct}%` }}
            title="Active"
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
            {bmrCalories.toLocaleString()}
            <span className="ml-1 font-sans text-xs font-semibold text-[#6b7380]">kcal</span>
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
            {activeCalories.toLocaleString()}
            <span className="ml-1 font-sans text-xs font-semibold text-[#6b7380]">kcal</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function StepsCard({ steps, stepGoal }: { steps: number; stepGoal: number }) {
  const band = BAND_STYLES[bandFromRatio(steps, stepGoal)];
  const progress = stepGoal > 0 ? Math.min(steps / stepGoal, 1) : 0;
  const pct = stepGoal > 0 ? Math.round((steps / stepGoal) * 100) : 0;

  return (
    <div className="whoop-card-hero flex h-full flex-col justify-between p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FootstepsIcon size={15} className="text-whoop-teal" />
          <p className="whoop-eyebrow">Steps</p>
        </div>
        <span className={`text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums ${band.text}`}>
          {pct}%
        </span>
      </div>
      <div className="my-4 flex flex-1 flex-col items-center justify-center">
        <ProgressRing progress={progress} stroke={band.stroke} size={136} strokeWidth={10}>
          <div className="text-center">
            <p className="whoop-metric text-3xl font-extrabold leading-none text-white">
              {steps.toLocaleString()}
            </p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
              Steps
            </p>
          </div>
        </ProgressRing>
      </div>
      <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
        <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#6b7380]">
          Daily Target
        </span>
        <span className="font-bold tabular-nums text-[#b4bcc8]">{stepGoal.toLocaleString()}</span>
      </div>
    </div>
  );
}

function SleepCard({
  sleepHours,
  sleepScore,
  onClick,
}: {
  sleepHours: number;
  sleepScore: number | null;
  onClick: () => void;
}) {
  const scoreProgress = sleepScore !== null ? Math.min(sleepScore / 100, 1) : 0;
  const scoreStroke =
    sleepScore !== null ? BAND_STYLES[bandFromSleepScore(sleepScore)].stroke : "#7ba1bb";

  return (
    <button
      type="button"
      onClick={onClick}
      className="whoop-card-hero group flex h-full flex-col justify-between p-5 text-left transition hover:border-border-strong"
    >
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-2">
          <MoonIcon size={15} className="text-whoop-sleep" />
          <p className="whoop-eyebrow text-whoop-sleep">Sleep Performance</p>
        </div>
        <ChevronRightIcon
          size={15}
          className="text-[#58606e] transition group-hover:translate-x-0.5 group-hover:text-white"
        />
      </div>

      <div className="my-4 flex flex-1 flex-col items-center justify-center">
        {sleepScore !== null ? (
          <ProgressRing progress={scoreProgress} stroke={scoreStroke} size={136} strokeWidth={10}>
            <div className="text-center">
              <p className="whoop-metric text-4xl font-extrabold leading-none text-white">
                {sleepScore}
                <span className="text-lg font-bold text-[#8e96a3]">%</span>
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
                Score
              </p>
            </div>
          </ProgressRing>
        ) : (
          <div className="flex h-32 w-32 items-center justify-center rounded-full border border-border bg-surface-raised">
            <span className="text-[#58606e]">—</span>
          </div>
        )}
      </div>

      <div className="flex w-full items-center justify-between border-t border-border pt-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#6b7380]">
          Duration
        </span>
        <span className="whoop-metric text-xl font-bold leading-none text-white">
          {formatHoursAsHm(sleepHours)}
        </span>
      </div>
    </button>
  );
}

function MetricCard({
  icon,
  label,
  value,
  unit,
  detail,
  accent,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  accent: string;
  onClick?: () => void;
}) {
  const className =
    "whoop-card group flex flex-col justify-between p-4 text-left transition";
  const interactive = onClick ? "hover:border-border-strong hover:bg-[#151920]" : "";

  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className={accent}>{icon}</span>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8e96a3]">
            {label}
          </p>
        </div>
        {onClick && (
          <ChevronRightIcon
            size={14}
            className="text-[#58606e] transition group-hover:translate-x-0.5 group-hover:text-white"
          />
        )}
      </div>
      <p className="whoop-metric mt-3 text-4xl font-extrabold leading-none text-white">
        {value}
        {unit && (
          <span className="ml-1 font-sans text-xs font-bold uppercase tracking-[0.1em] text-[#6b7380]">
            {unit}
          </span>
        )}
      </p>
      {detail && (
        <p className={`mt-2 text-[11px] font-bold uppercase tracking-[0.1em] ${accent}`}>
          {detail}
        </p>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${className} ${interactive}`}>
        {body}
      </button>
    );
  }

  return <div className={className}>{body}</div>;
}
