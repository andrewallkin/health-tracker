import { useState } from "react";

import { formatSevenDayAvgKg, formatWeightKg, type WeightChartDay } from "../../lib/checkIn";
import { formatShortDate } from "../../lib/dates";
import { seriesPath, sparseTickIndices } from "../../lib/weightChart";
import { ScaleIcon } from "../shared/Icons";

export type { WeightChartDay } from "../../lib/checkIn";

interface CheckInWeightChartProps {
  days: WeightChartDay[];
  onSelectDate: (dateKey: string) => void;
  title?: string;
}

const WIDTH = 420;
const HEIGHT = 176;
const PAD_LEFT = 40;
const PAD_RIGHT = 14;
const PAD_TOP = 14;
const PAD_BOTTOM_DEFAULT = 12;
const PAD_BOTTOM_COMPACT = 24;

export function CheckInWeightChart({
  days,
  onSelectDate,
  title = "Weight",
}: CheckInWeightChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const compact = days.length > 7;
  const padBottom = compact ? PAD_BOTTOM_COMPACT : PAD_BOTTOM_DEFAULT;

  const values = days.flatMap((day) => {
    const points: number[] = [];
    if (day.weight !== null) points.push(day.weight);
    if (day.avg) points.push(day.avg.averageKg);
    return points;
  });
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = Math.max((rawMax - rawMin) * 0.18, 0.4);
  const yMin = rawMin - pad;
  const yMax = rawMax + pad;
  const yRange = yMax - yMin || 1;

  const innerWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerHeight = HEIGHT - PAD_TOP - padBottom;
  const lastIndex = Math.max(days.length - 1, 1);

  const xOf = (index: number) => PAD_LEFT + (index / lastIndex) * innerWidth;
  const yOf = (value: number) => PAD_TOP + (1 - (value - yMin) / yRange) * innerHeight;

  const weightPath = seriesPath(
    days.map((day) => day.weight),
    xOf,
    yOf,
  );
  const avgPath = seriesPath(
    days.map((day) => (day.avg ? day.avg.averageKg : null)),
    xOf,
    yOf,
  );

  const ticks = [yMax, (yMin + yMax) / 2, yMin];
  const hovered = hoverIndex !== null ? days[hoverIndex] : null;
  const sparseTicks = compact ? sparseTickIndices(days.length) : [];

  const indexFromClientX = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WIDTH;
    let nearest = 0;
    let best = Infinity;
    for (let index = 0; index < days.length; index += 1) {
      const delta = Math.abs(xOf(index) - x);
      if (delta < best) {
        best = delta;
        nearest = index;
      }
    }
    return nearest;
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="whoop-eyebrow flex items-center gap-2 text-white">
          <ScaleIcon size={14} className="text-whoop-teal" />
          {title}
        </p>
        <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-whoop-teal" />
            Daily
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-whoop-blue" />
            7-Day Avg
          </span>
        </div>
      </div>

      <div className="relative">
        {hovered && (
          <div className="pointer-events-none absolute right-0 top-0 z-10 rounded-lg border border-border-strong bg-[#0b0e12]/95 px-3 py-2 text-left shadow-xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8e96a3]">
              {formatShortDate(hovered.date)}
            </p>
            <p className="mt-1 text-xs font-bold tabular-nums text-whoop-teal">
              Daily {hovered.weight !== null ? `${formatWeightKg(hovered.weight)} kg` : "—"}
            </p>
            <p className="text-xs font-bold tabular-nums text-whoop-blue">
              7d Avg {hovered.avg ? `${formatSevenDayAvgKg(hovered.avg.averageKg)} kg` : "—"}
            </p>
          </div>
        )}

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-48 w-full sm:h-56"
          role="img"
          aria-label={`${title} weight and 7-day average`}
          onPointerMove={(event) => {
            setHoverIndex(indexFromClientX(event.clientX, event.currentTarget));
          }}
          onPointerLeave={() => setHoverIndex(null)}
          onPointerUp={(event) => {
            const index = indexFromClientX(event.clientX, event.currentTarget);
            onSelectDate(days[index].date);
          }}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD_LEFT}
                x2={WIDTH - PAD_RIGHT}
                y1={yOf(tick)}
                y2={yOf(tick)}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />
              <text
                x={PAD_LEFT - 8}
                y={yOf(tick) + 3}
                textAnchor="end"
                fill="#6b7380"
                fontSize="10"
                fontWeight="600"
              >
                {formatSevenDayAvgKg(tick)}
              </text>
            </g>
          ))}

          {hoverIndex !== null && (
            <line
              x1={xOf(hoverIndex)}
              x2={xOf(hoverIndex)}
              y1={PAD_TOP}
              y2={HEIGHT - padBottom}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
          )}

          {avgPath && (
            <path
              d={avgPath}
              fill="none"
              stroke="#0093e7"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray="4 3"
            />
          )}
          {weightPath && (
            <path
              d={weightPath}
              fill="none"
              stroke="#00f19f"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {days.map((day, index) =>
            day.avg ? (
              <circle
                key={`${day.date}-avg`}
                cx={xOf(index)}
                cy={yOf(day.avg.averageKg)}
                r={hoverIndex === index ? 3.5 : 2.5}
                fill="#0093e7"
              />
            ) : null,
          )}
          {days.map((day, index) =>
            day.weight !== null ? (
              <circle
                key={`${day.date}-weight`}
                cx={xOf(index)}
                cy={yOf(day.weight)}
                r={hoverIndex === index ? 5.5 : 4}
                fill="#00f19f"
                stroke="#111418"
                strokeWidth="1.5"
              />
            ) : null,
          )}

          {compact &&
            sparseTicks.map((index) => (
              <text
                key={days[index].date}
                x={xOf(index)}
                y={HEIGHT - 5}
                textAnchor="middle"
                fill="#6b7380"
                fontSize="10"
                fontWeight="600"
              >
                {formatShortDate(days[index].date)}
              </text>
            ))}
        </svg>
      </div>

      {!compact && (
        <div className="mt-2 grid grid-cols-7 gap-1 border-t border-border pt-2">
          {days.map((day) => (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDate(day.date)}
              className="rounded-md px-0.5 py-1.5 text-center transition hover:bg-surface-raised"
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6b7380]">
                {day.weekday}
              </p>
              <p className="mt-0.5 text-xs font-bold tabular-nums text-white">
                {day.weight !== null ? formatWeightKg(day.weight) : "—"}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
