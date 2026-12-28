import { describe, expect, it } from "vitest";
import type { State } from "../generated/State";
import { formatClock, playedMs } from "./clock";

describe("formatClock", () => {
  it("writes minutes and seconds", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(59_999)).toBe("0:59");
    expect(formatClock(605_000)).toBe("10:05");
  });

  it("adds hours past sixty minutes", () => {
    expect(formatClock(3_600_000)).toBe("1:00:00");
    expect(formatClock(3_725_000)).toBe("1:02:05");
  });
});

function clock(elapsedMs: number, lastMs: number | null): State {
  return { elapsedMs, lastMs } as State;
}

describe("playedMs", () => {
  it("adds the running stretch to the stored time", () => {
    expect(playedMs(clock(5000, 1000), 1750)).toBe(5750);
  });

  it("is the stored time alone while the clock is stopped", () => {
    expect(playedMs(clock(5000, null), 9999)).toBe(5000);
  });

  it("never goes backwards if the phone's clock does", () => {
    expect(playedMs(clock(5000, 1000), 400)).toBe(5000);
  });
});
