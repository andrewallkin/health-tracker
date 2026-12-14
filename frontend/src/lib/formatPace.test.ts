import { describe, expect, it } from "vitest";
import { formatPaceSecPerKm } from "./formatPace";

describe("formatPaceSecPerKm", () => {
  it("formats whole minutes and zero-padded seconds", () => {
    expect(formatPaceSecPerKm(273)).toBe("4:33/km");
    expect(formatPaceSecPerKm(60)).toBe("1:00/km");
  });
});