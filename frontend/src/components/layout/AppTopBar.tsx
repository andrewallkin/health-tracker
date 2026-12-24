import type { AppSection } from "../../types/health";
import type { DashboardTab } from "../../types/nutrition";
import {
  ActivityPulseIcon,
  GearIcon,
  ScaleIcon,
  SignOutIcon,
  UtensilsIcon,
  WhoopBrandMark,
} from "../shared/Icons";

interface AppTopBarProps {
  section: AppSection;
  dashboardTab: DashboardTab;
  onSectionChange: (section: AppSection) => void;
  onDashboardTabChange: (tab: DashboardTab) => void;
  onOpenSettings?: () => void;
  onLogout?: () => void;
}

const SECTIONS: {
  id: AppSection;
  label: string;
  Icon: typeof UtensilsIcon;
}[] = [
  { id: "food", label: "Food", Icon: UtensilsIcon },
  { id: "activity", label: "Activity", Icon: ActivityPulseIcon },
  { id: "check-in", label: "Check-in", Icon: ScaleIcon },
];

const PERIODS: { id: DashboardTab; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

export function AppTopBar({
  section,
  dashboardTab,
  onSectionChange,
  onDashboardTabChange,
  onOpenSettings,
  onLogout,
}: AppTopBarProps) {
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-border bg-[#07090b]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:h-16 lg:px-8">
        <div className="flex items-center gap-8">
          <button
            type="button"
            onClick={() => onSectionChange("food")}
            className="flex items-center focus:outline-none"
            aria-label="Health Tracker home"
          >
            <WhoopBrandMark />
          </button>

          <nav
            aria-label="App sections"
            className="hidden h-16 items-stretch gap-1 lg:flex"
          >
            {SECTIONS.map(({ id, label, Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSectionChange(id)}
                  className={`relative flex items-center gap-2 px-4 text-xs font-bold uppercase tracking-[0.14em] transition ${
                    active ? "text-white" : "text-[#8e96a3] hover:text-white"
                  }`}
                >
                  <Icon
                    size={15}
                    className={active ? "text-whoop-teal" : "text-[#58606e]"}
                  />
                  {label}
                  {active && (
                    <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-whoop-teal shadow-[0_0_8px_#00f19f]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <nav
            aria-label="Dashboard timeframe"
            className="hidden items-center rounded-lg border border-border bg-surface-elevated p-1 lg:flex"
          >
            {PERIODS.map((period) => {
              const active = dashboardTab === period.id;
              return (
                <button
                  key={period.id}
                  type="button"
                  onClick={() => onDashboardTabChange(period.id)}
                  className={`rounded-md px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                    active
                      ? "bg-whoop-teal text-[#050809]"
                      : "text-[#8e96a3] hover:text-white"
                  }`}
                >
                  {period.label}
                </button>
              );
            })}
          </nav>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-elevated text-[#8e96a3] transition hover:border-border-strong hover:text-white"
            >
              <GearIcon size={18} />
            </button>
          )}

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-elevated text-[#8e96a3] transition hover:border-border-strong hover:text-white"
            >
              <SignOutIcon size={18} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
