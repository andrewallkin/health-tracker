export type TargetBand = "poor" | "fair" | "good" | "great";

export interface BandStyle {
  stroke: string;
  fill: string;
  bg: string;
  text: string;
  badgeBg: string;
}

/**
 * WHOOP Recovery & Performance Spectrum:
 * - poor:   #FF0026 (Low / Red)
 * - fair:   #FF6B2B (Sub-optimal / Amber-Red)
 * - good:   #FFDE00 (Moderate / Yellow)
 * - great:  #16EC06 (Peak / Recovery Green)
 */
export const BAND_STYLES: Record<TargetBand, BandStyle> = {
  poor: {
    stroke: "#ff0026",
    fill: "rgb(255 0 38 / 0.14)",
    bg: "bg-[#ff0026]/85",
    text: "text-[#ff3352]",
    badgeBg: "bg-[#ff0026]/15 text-[#ff3352]",
  },
  fair: {
    stroke: "#ff8c00",
    fill: "rgb(255 140 0 / 0.14)",
    bg: "bg-[#ff8c00]/85",
    text: "text-[#ffa333]",
    badgeBg: "bg-[#ff8c00]/15 text-[#ffa333]",
  },
  good: {
    stroke: "#ffde00",
    fill: "rgb(255 222 0 / 0.14)",
    bg: "bg-[#ffde00]/85",
    text: "text-[#ffde00]",
    badgeBg: "bg-[#ffde00]/15 text-[#ffde00]",
  },
  great: {
    stroke: "#16ec06",
    fill: "rgb(22 236 6 / 0.14)",
    bg: "bg-[#16ec06]/85",
    text: "text-[#16ec06]",
    badgeBg: "bg-[#16ec06]/15 text-[#16ec06]",
  },
};

/** Higher actual vs target is better. */
export function bandFromRatio(actual: number, target: number): TargetBand {
  if (target <= 0) return "poor";
  const ratio = actual / target;
  if (ratio < 0.5) return "poor";
  if (ratio < 0.75) return "fair";
  if (ratio < 1) return "good";
  return "great";
}

/** Sleep score 0–100 bands (green from 80 up). */
export function bandFromSleepScore(score: number): TargetBand {
  if (score < 60) return "poor";
  if (score < 70) return "fair";
  if (score < 80) return "good";
  return "great";
}

/** Lower value vs ceiling is better (e.g. stress). */
export function bandFromCeiling(value: number, ceiling: number): TargetBand {
  if (ceiling <= 0) return "great";
  const ratio = value / ceiling;
  if (ratio <= 0.5) return "great";
  if (ratio <= 0.75) return "good";
  if (ratio <= 1) return "fair";
  return "poor";
}

export function styleForRatio(actual: number, target: number): BandStyle {
  return BAND_STYLES[bandFromRatio(actual, target)];
}

export function styleForCeiling(value: number, ceiling: number): BandStyle {
  return BAND_STYLES[bandFromCeiling(value, ceiling)];
}

export function heatClassFromRatio(actual: number, target: number): string {
  return styleForRatio(actual, target).bg;
}
