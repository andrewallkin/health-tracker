import { CheckInDayView } from "../checkin/CheckInDayView";
import { CheckInMonthView } from "../checkin/CheckInMonthView";
import { CheckInWeekView } from "../checkin/CheckInWeekView";
import { HealthDayView } from "../health/HealthDayView";
import { HealthMonthView } from "../health/HealthMonthView";
import { HealthWeekView } from "../health/HealthWeekView";
import { Dashboard } from "../nutrition/dashboard/Dashboard";
import { MonthView } from "../nutrition/dashboard/MonthView";
import { WeekView } from "../nutrition/dashboard/WeekView";
import type { useCheckInData } from "../../hooks/useCheckInData";
import type { useNutritionData } from "../../hooks/useNutritionData";
import { isFutureDate } from "../../lib/logLabels";
import { TOP_BAR_OFFSET } from "../../lib/layout";
import type { AppSection } from "../../types/health";
import type { AppView, DashboardTab } from "../../types/nutrition";
import { AppTopBar } from "./AppTopBar";
import { HomeFooter } from "./HomeFooter";

type NutritionData = ReturnType<typeof useNutritionData>;
type CheckInData = ReturnType<typeof useCheckInData>;

const PERIODS: { id: DashboardTab; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

interface MainDashboardShellProps {
  appSection: AppSection;
  dashboardTab: DashboardTab;
  selectedDate: string;
  nutrition: NutritionData;
  checkIn: CheckInData;
  onSectionChange: (section: AppSection) => void;
  onDashboardTabChange: (tab: DashboardTab) => void;
  onDateChange: (dateKey: string) => void;
  onOpenDay: (dateKey: string) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  onViewChange: (view: AppView) => void;
  onOpenCheckInForm: () => void;
}

export function MainDashboardShell({
  appSection,
  dashboardTab,
  selectedDate,
  nutrition,
  checkIn,
  onSectionChange,
  onDashboardTabChange,
  onDateChange,
  onOpenDay,
  onOpenSettings,
  onLogout,
  onViewChange,
  onOpenCheckInForm,
}: MainDashboardShellProps) {
  const {
    entries,
    entriesReloadKey,
    goal,
    loadingNutrition,
    loadError,
    deleteEntryError,
    nutritionReady,
    isNotTracked,
    handleDeleteEntry,
    dismissDeleteEntryError,
    retryBootstrap,
    markSelectedDayNotTracked,
    unmarkSelectedDayNotTracked,
  } = nutrition;

  return (
    <>
      <AppTopBar
        section={appSection}
        dashboardTab={dashboardTab}
        onSectionChange={onSectionChange}
        onDashboardTabChange={onDashboardTabChange}
        onOpenSettings={onOpenSettings}
        onLogout={onLogout}
      />

      <div className={TOP_BAR_OFFSET}>
        {/* Mobile period switcher (promoted into AppTopBar on desktop lg+) */}
        <div className="mx-auto w-full max-w-[1360px] px-4 pt-3 sm:px-6 lg:hidden">
          <nav
            aria-label="Dashboard views"
            className="grid grid-cols-3 rounded-lg border border-border bg-surface-elevated p-1"
          >
            {PERIODS.map((tab) => {
              const active = dashboardTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onDashboardTabChange(tab.id)}
                  className={`rounded-md py-2 text-[11px] font-bold uppercase tracking-[0.14em] transition ${
                    active
                      ? "bg-whoop-teal text-[#050809]"
                      : "text-[#8e96a3] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {appSection === "food" && loadingNutrition && (
          <div className="page-shell">
            <div className="whoop-card px-6 py-16 text-center">
              <p className="whoop-eyebrow">Loading nutrition telemetry…</p>
            </div>
          </div>
        )}

        {appSection === "food" && loadError && (
          <div className="page-shell">
            <div className="whoop-card px-6 py-12 text-center">
              <p className="text-sm font-medium text-[#ff4d67]">{loadError}</p>
              <button
                type="button"
                onClick={retryBootstrap}
                className="whoop-btn-secondary mt-4 px-5 py-2.5"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {appSection === "food" && nutritionReady && dashboardTab === "day" && goal && (
          <Dashboard
            selectedDate={selectedDate}
            entries={entries}
            goal={goal}
            isNotTracked={isNotTracked}
            deleteError={deleteEntryError}
            onDismissDeleteError={dismissDeleteEntryError}
            onDateChange={onDateChange}
            onDeleteEntry={handleDeleteEntry}
            onMarkNotTracked={markSelectedDayNotTracked}
            onUnmarkNotTracked={unmarkSelectedDayNotTracked}
            onEditEntry={(id) => {
              const entry = entries.find((e) => e.id === id);
              if (!entry) return;
              if (entry.savedMealId) {
                onViewChange({ type: "log-meal", mealId: entry.savedMealId, entryId: id });
              } else {
                onViewChange({ type: "quick-log", entryId: id });
              }
            }}
            onAddFood={
              !isFutureDate(selectedDate) ? () => onViewChange({ type: "add-food" }) : undefined
            }
            onOpenLibrary={
              !isFutureDate(selectedDate)
                ? () => onViewChange({ type: "saved-meals", tab: "foods" })
                : undefined
            }
          />
        )}

        {appSection === "food" && nutritionReady && dashboardTab === "week" && goal && (
          <WeekView
            anchorDate={selectedDate}
            goal={goal}
            entriesVersion={entriesReloadKey}
            onAnchorChange={onDateChange}
            onSelectDate={onOpenDay}
          />
        )}

        {appSection === "food" && nutritionReady && dashboardTab === "month" && goal && (
          <MonthView
            anchorDate={selectedDate}
            goal={goal}
            entriesVersion={entriesReloadKey}
            onAnchorChange={onDateChange}
            onSelectDate={onOpenDay}
          />
        )}

        {appSection === "activity" && dashboardTab === "day" && (
          <HealthDayView selectedDate={selectedDate} onDateChange={onDateChange} />
        )}

        {appSection === "activity" && dashboardTab === "week" && (
          <HealthWeekView
            anchorDate={selectedDate}
            onAnchorChange={onDateChange}
            onSelectDate={onOpenDay}
          />
        )}

        {appSection === "activity" && dashboardTab === "month" && (
          <HealthMonthView
            anchorDate={selectedDate}
            onAnchorChange={onDateChange}
            onSelectDate={onOpenDay}
          />
        )}

        {appSection === "check-in" && dashboardTab === "day" && (
          <CheckInDayView
            selectedDate={selectedDate}
            checkIn={checkIn.checkIn}
            sevenDayAvg={checkIn.sevenDayAvg}
            rollingDeltas={checkIn.rollingDeltas}
            checkInLoading={checkIn.loadingCheckIn}
            checkInLoadError={checkIn.checkInLoadError}
            deleteCheckInError={checkIn.deleteCheckInError}
            isDeletingCheckIn={checkIn.isDeletingCheckIn}
            onDateChange={onDateChange}
            onAddCheckIn={onOpenCheckInForm}
            onEditCheckIn={onOpenCheckInForm}
            onDeleteCheckIn={() => void checkIn.handleDeleteCheckIn()}
            onDismissDeleteCheckInError={checkIn.dismissDeleteCheckInError}
          />
        )}

        {appSection === "check-in" && dashboardTab === "week" && (
          <CheckInWeekView
            anchorDate={selectedDate}
            onAnchorChange={onDateChange}
            onSelectDate={onOpenDay}
          />
        )}

        {appSection === "check-in" && dashboardTab === "month" && (
          <CheckInMonthView
            anchorDate={selectedDate}
            onAnchorChange={onDateChange}
            onSelectDate={onOpenDay}
          />
        )}
      </div>

      <HomeFooter active={appSection} onChange={onSectionChange} />
    </>
  );
}
