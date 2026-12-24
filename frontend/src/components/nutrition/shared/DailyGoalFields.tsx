import type { ReactNode } from "react";

import { DecimalInput } from "../../shared/DecimalInput";
import type { DailyGoalFieldValues } from "./dailyGoalFieldUtils";

interface DailyGoalFieldsProps {
  values: DailyGoalFieldValues;
  onChange: (values: DailyGoalFieldValues) => void;
}

export function DailyGoalFields({ values, onChange }: DailyGoalFieldsProps) {
  return (
    <>
      <Field label="Daily calorie target (kcal)">
        <DecimalInput
          allowDecimal={false}
          value={values.calories}
          onChange={(calories) => onChange({ ...values, calories })}
          className="whoop-input"
        />
      </Field>

      <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Protein (g)">
          <DecimalInput
            value={values.protein}
            onChange={(protein) => onChange({ ...values, protein })}
            className="whoop-input"
          />
        </Field>
        <Field label="Carbs (g)">
          <DecimalInput
            value={values.carbs}
            onChange={(carbs) => onChange({ ...values, carbs })}
            className="whoop-input"
          />
        </Field>
        <Field label="Fat (g)">
          <DecimalInput
            value={values.fat}
            onChange={(fat) => onChange({ ...values, fat })}
            className="whoop-input"
          />
        </Field>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="whoop-eyebrow mb-2 block">{label}</span>
      {children}
    </label>
  );
}
