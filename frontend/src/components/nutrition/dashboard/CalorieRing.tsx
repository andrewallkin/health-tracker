interface CalorieRingProps {
  consumed: number;
  goal: number;
}

export function CalorieRing({ consumed, goal }: CalorieRingProps) {
  const ratio = goal > 0 ? consumed / goal : 0;
  const percent = Math.min(ratio, 1);
  const displayPct = Math.round(ratio * 100);
  const isOver = ratio > 1.05;
  const strokeColor = isOver ? "#ff0026" : "#00f19f";

  const size = 224;
  const radius = 92;
  const stroke = 12;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent);

  return (
    <div className="relative mx-auto flex h-56 w-56 items-center justify-center">
      <svg
        className="-rotate-90"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius + 11}
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="1"
          strokeDasharray="2 6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1f242c"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="butt"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            filter: `drop-shadow(0 0 8px ${isOver ? "rgba(255,0,38,0.4)" : "rgba(0,241,159,0.35)"})`,
          }}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8e96a3]">
          Intake
        </span>
        <span className="whoop-metric mt-1 text-5xl font-extrabold leading-none text-white">
          {consumed.toLocaleString()}
        </span>
        <span className="mt-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#8e96a3] tabular-nums">
          / {goal.toLocaleString()} kcal
        </span>
        <span
          className={`mt-2.5 rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] tabular-nums ${
            isOver
              ? "bg-whoop-red/15 text-[#ff4d67]"
              : "bg-whoop-teal/15 text-whoop-teal"
          }`}
        >
          {displayPct}%
        </span>
      </div>
    </div>
  );
}
