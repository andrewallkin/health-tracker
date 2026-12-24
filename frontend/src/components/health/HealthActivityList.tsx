import { ACTIVITY_TYPE_LABELS } from "../../data/mockHealth";
import { formatMinutesAsHm } from "../../lib/formatDuration";
import type { HealthActivity } from "../../types/health";
import { ActivityTypeIcon } from "../shared/Icons";

interface HealthActivityListProps {
  activities: HealthActivity[];
}

export function HealthActivityList({ activities }: HealthActivityListProps) {
  if (activities.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border-strong bg-surface-raised/40 px-4 py-10 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6b7380]">
          No recorded activities
        </p>
      </div>
    );
  }

  const ordered = [...activities].sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-3">
      {ordered.map((activity) => (
        <article
          key={activity.id}
          className="rounded-lg border border-white/[0.06] bg-surface-raised p-4 transition hover:border-border-strong"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-whoop-blue/35 bg-whoop-blue/10 text-whoop-blue">
                <ActivityTypeIcon type={activity.type} size={18} />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-white">{activity.name}</h3>
                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] tabular-nums text-[#8e96a3]">
                  {ACTIVITY_TYPE_LABELS[activity.type]} · {activity.startTime}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded border border-whoop-teal/30 bg-whoop-teal/10 px-2.5 py-1 text-xs font-bold uppercase tracking-[0.08em] tabular-nums text-whoop-teal">
              {activity.calories} kcal
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-border pt-3">
            <MiniStat label="Duration" value={formatMinutesAsHm(activity.durationMin)} />
            <MiniStat label="Avg HR" value={`${activity.avgHr} bpm`} />
            <MiniStat
              label="Distance"
              value={activity.distanceKm ? `${activity.distanceKm} km` : "—"}
            />
          </div>
        </article>
      ))}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#6b7380]">{label}</p>
      <p className="whoop-metric mt-1 text-lg font-bold leading-none text-white">{value}</p>
    </div>
  );
}
