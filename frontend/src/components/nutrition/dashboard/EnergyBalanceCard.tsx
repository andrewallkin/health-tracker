import type { EnergyBalance } from "../../../lib/energyBalance";

interface EnergyBalanceCardProps {
  balance: EnergyBalance;
  /** day = plain labels; average = "Avg …" labels + optional Based on N days */
  mode: "day" | "average";
}

function netTone(net: number): { valueClass: string; badgeClass: string; label: string } {
  if (net < 0) {
    return {
      valueClass: "text-whoop-teal",
      badgeClass: "bg-whoop-teal/15 text-whoop-teal",
      label: "Deficit",
    };
  }
  if (net > 0) {
    return {
      valueClass: "text-[#ff4d67]",
      badgeClass: "bg-whoop-red/15 text-[#ff4d67]",
      label: "Surplus",
    };
  }
  return {
    valueClass: "text-white",
    badgeClass: "bg-white/10 text-[#b4bcc8]",
    label: "Balanced",
  };
}

function unavailableMessage(reason: "disconnected" | "error" | "missing"): string {
  if (reason === "disconnected") return "Connect Garmin in Settings to see burn";
  if (reason === "error") return "Could not load burn data";
  return "Burn data unavailable";
}

export function EnergyBalanceCard({ balance, mode }: EnergyBalanceCardProps) {
  const eatenLabel = mode === "average" ? "Avg eaten" : "Eaten";
  const burnedLabel = mode === "average" ? "Avg burned" : "Burned";
  const netLabel = mode === "average" ? "Avg net" : "Net";

  return (
    <section
      aria-label="Energy balance"
      className="whoop-card flex flex-col justify-between p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="whoop-eyebrow">Energy Balance</h2>
          {balance.status === "ready" &&
            mode === "average" &&
            balance.daysUsed != null &&
            balance.daysUsed > 0 && (
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#6b7380]">
                · {balance.daysUsed}d
              </span>
            )}
        </div>
        {balance.status === "ready" && (
          <span
            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${netTone(balance.net).badgeClass}`}
          >
            {netTone(balance.net).label}
          </span>
        )}
      </div>

      {balance.status === "loading" && (
        <div className="grid grid-cols-3 gap-2.5" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg bg-surface-raised" />
          ))}
        </div>
      )}

      {balance.status === "unavailable" && (
        <p className="py-4 text-center text-xs font-medium uppercase tracking-[0.08em] text-[#6b7380]">
          {unavailableMessage(balance.reason)}
        </p>
      )}

      {balance.status === "ready" && (
        <div className="grid grid-cols-3 gap-2.5">
          <Metric label={eatenLabel} value={balance.eaten} valueClass="text-white" />
          <Metric label={burnedLabel} value={balance.burned} valueClass="text-whoop-blue" />
          <Metric
            label={netLabel}
            value={balance.net}
            valueClass={netTone(balance.net).valueClass}
            emphasize
          />
        </div>
      )}
    </section>
  );
}

function Metric({
  label,
  value,
  valueClass,
  emphasize,
}: {
  label: string;
  value: number;
  valueClass: string;
  emphasize?: boolean;
}) {
  const display = emphasize && value > 0 ? `+${value.toLocaleString()}` : value.toLocaleString();
  return (
    <div
      className={`flex flex-col justify-between rounded-lg border px-3 py-3 ${
        emphasize
          ? "border-border-strong bg-[#1a2028]"
          : "border-white/[0.06] bg-surface-raised"
      }`}
    >
      <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#8e96a3]">
        {label}
      </span>
      <span className={`whoop-metric mt-2 text-2xl font-bold leading-none ${valueClass}`}>
        {display}
      </span>
      <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#58606e]">
        kcal
      </span>
    </div>
  );
}
