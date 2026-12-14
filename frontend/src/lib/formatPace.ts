/** Format seconds per kilometer as `m:ss/km` (e.g. 273 → `4:33/km`). */
export function formatPaceSecPerKm(secPerKm: number): string {
  const total = Math.max(0, Math.round(secPerKm));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}/km`;
}