import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { DailyGoalFields } from "../components/nutrition/shared/DailyGoalFields";
import {
  dailyGoalFromFieldValues,
  fieldValuesFromDailyGoal,
  isValidDailyGoal,
  type DailyGoalFieldValues,
} from "../components/nutrition/shared/dailyGoalFieldUtils";
import { WhoopBrandMark } from "../components/shared/Icons";
import type { DailyGoal } from "../types/nutrition";
import { DEFAULT_DAILY_GOAL, fetchGoals, updateGoals } from "../lib/api";
import { getErrorMessage } from "../lib/errors";

export function OnboardingGoalsPage() {
  const navigate = useNavigate();
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [goalFields, setGoalFields] = useState<DailyGoalFieldValues>(() =>
    fieldValuesFromDailyGoal(DEFAULT_DAILY_GOAL),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchGoals()
      .then((goal) => {
        if (!cancelled && goal !== null) {
          navigate("/", { replace: true });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Could not check your goals"));
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingExisting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const goal = dailyGoalFromFieldValues(goalFields);
  const isValid = isValidDailyGoal(goal);

  const saveGoal = async (payload: DailyGoal) => {
    setSaving(true);
    setError(null);
    try {
      await updateGoals(payload);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Could not save your targets"));
    } finally {
      setSaving(false);
    }
  };

  const handleContinue = () => {
    if (!isValid || saving) return;
    void saveGoal(goal);
  };

  const handleSkip = () => {
    if (saving) return;
    void saveGoal(DEFAULT_DAILY_GOAL);
  };

  if (checkingExisting) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="whoop-eyebrow">Loading…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-5 flex justify-center">
            <WhoopBrandMark />
          </div>
          <h1 className="text-2xl font-extrabold uppercase tracking-[0.12em] text-white">
            Set Daily Targets
          </h1>
          <p className="mt-1.5 text-sm text-[#8e96a3]">
            These drive your calorie gauge, macro bars, and remaining budget.
          </p>
        </div>

        <div className="whoop-card-hero space-y-4 p-6 sm:p-7">
          {error && (
            <p className="rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3.5 py-2.5 text-sm text-[#ff7085]">
              {error}
            </p>
          )}

          <DailyGoalFields values={goalFields} onChange={setGoalFields} />

          <button
            type="button"
            disabled={!isValid || saving}
            onClick={handleContinue}
            className="whoop-btn-primary w-full py-3.5"
          >
            {saving ? "Saving…" : "Continue"}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSkip}
            className="whoop-btn-secondary w-full py-3"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
