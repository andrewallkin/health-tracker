import { useEffect, useState } from "react";
import { fetchCheckInsInRange } from "../../lib/api";
import {
  checkInWeekFetchRange,
  formatSevenDayAvgKg,
  sevenDayWeightAverageAsOf,
  toWeightChartDays,
} from "../../lib/checkIn";
import {
  addWeeks,
  formatWeekRange,
  getWeekRange,
  toDateKey,
  trailingSevenDayDates,
} from "../../lib/dates";
import { PAGE_SHELL } from "../../lib/layout";
import type { CheckIn } from "../../types/health";
import { DateNav } from "../layout/DateNav";
import { CheckInWeightChart, type WeightChartDay } from "./CheckInWeightChart";

interface CheckInWeekViewProps {
  anchorDate: string;
  onAnchorChange: (dateKey: string) => void;
  onSelectDate: (dateKey: string) => void;
}

export function CheckInWeekView({
  anchorDate,
  onAnchorChange,
  onSelectDate,
}: CheckInWeekViewProps) {
  const { start, end, dates: weekDates } = getWeekRange(anchorDate);
  const today = toDateKey();
  const { from, to } = checkInWeekFetchRange(start, end, today);
  const rangeKey = `${from}:${to}`;
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loadedRange, setLoadedRange] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCheckInsInRange(from, to)
      .then((loaded) => {
        if (!cancelled) {
          setCheckIns(loaded);
          setLoadedRange(rangeKey);
        }
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [from, to, rangeKey]);

  const displayCheckIns = loadedRange === rangeKey ? checkIns : [];
  const weightDays = toWeightChartDays(weekDates, displayCheckIns, today);
  const rollingDays = toWeightChartDays(trailingSevenDayDates(today), displayCheckIns, today);
  const loggedWeights = weightDays.filter((day) => day.weight !== null);
  const rollingLoggedWeights = rollingDays.filter((day) => day.weight !== null);
  const checkInDays = weekDates.filter((date) =>
    displayCheckIns.some((checkIn) => checkIn.checkInDate === date),
  ).length;
  const headlineDate = end > today ? today : end;
  const sundayAvg =
    start > today ? null : sevenDayWeightAverageAsOf(headlineDate, displayCheckIns, today);

  return (
    <div className={PAGE_SHELL}>
      <DateNav
        label={formatWeekRange(start, end)}
        sublabel="Weekly body weight"
        onPrev={() => onAnchorChange(addWeeks(anchorDate, -1))}
        onNext={() => onAnchorChange(addWeeks(anchorDate, 1))}
      />

      <div className="mb-5 grid grid-cols-3 gap-3 whoop-card p-4 sm:p-5">
        <Stat label="Days logged" value={checkInDays} accent="text-whoop-teal" />
        <Stat label="Weights logged" value={loggedWeights.length} accent="text-whoop-blue" />
        <Stat
          label="7-Day Avg"
          value={sundayAvg ? `${formatSevenDayAvgKg(sundayAvg.averageKg)} kg` : "—"}
          accent="text-white"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <WeightChartCard
          title="This week"
          days={weightDays}
          hasWeights={loggedWeights.length > 0 || weightDays.some((day) => day.avg)}
          emptyLabel="No weights logged this week"
          onSelectDate={onSelectDate}
        />
        <WeightChartCard
          title="Last 7 days"
          days={rollingDays}
          hasWeights={rollingLoggedWeights.length > 0 || rollingDays.some((day) => day.avg)}
          emptyLabel="No weights logged in the last 7 days"
          onSelectDate={onSelectDate}
        />
      </div>
    </div>
  );
}

function WeightChartCard({
  title,
  days,
  hasWeights,
  emptyLabel,
  onSelectDate,
}: {
  title: string;
  days: WeightChartDay[];
  hasWeights: boolean;
  emptyLabel: string;
  onSelectDate: (dateKey: string) => void;
}) {
  if (!hasWeights) {
    return (
      <div className="whoop-card border-dashed px-6 py-16 text-center">
        <p className="whoop-eyebrow">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div className="whoop-card p-5">
      <CheckInWeightChart days={days} title={title} onSelectDate={onSelectDate} />
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent: string;
}) {
  return (
    <div className="whoop-tile px-3.5 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8e96a3]">{label}</p>
      <p className={`whoop-metric mt-2 text-2xl font-bold leading-none whitespace-nowrap ${accent}`}>
        {value}
      </p>
    </div>
  );
}
