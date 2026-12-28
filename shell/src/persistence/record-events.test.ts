import { describe, expect, it } from "vitest";
import type { Phase } from "../generated/Phase";
import type { State } from "../generated/State";
import { EMPTY_LEVEL_RECORD, EMPTY_RECORDS } from "../model";
import { recordsAfter, recordStarted, recordWon } from "./record-events";

function game(phase: Phase, elapsedMs = 0): State {
  return { phase, elapsedMs, level: "master", puzzleId: "a" } as State;
}

describe("recordStarted", () => {
  it("adds the puzzle to its own level, once", () => {
    const once = recordStarted(EMPTY_RECORDS, "master", "a");
    expect(once.levels.master.played).toEqual(["a"]);
    expect(once.levels.extreme).toEqual(EMPTY_LEVEL_RECORD);
    expect(recordStarted(once, "master", "a")).toBe(once);
    expect(recordStarted(once, "master", "b").levels.master.played).toEqual(["a", "b"]);
    expect(EMPTY_RECORDS.levels.master.played).toEqual([]);
  });
});

describe("recordWon", () => {
  it("counts each win, and the best time only improves", () => {
    const first = recordWon(EMPTY_RECORDS, "extreme", 5000);
    expect(first.levels.extreme).toEqual({ played: [], finished: 1, bestMs: 5000 });
    const slower = recordWon(first, "extreme", 6000);
    expect(slower.levels.extreme).toEqual({ played: [], finished: 2, bestMs: 5000 });
    const faster = recordWon(slower, "extreme", 4000);
    expect(faster.levels.extreme).toEqual({ played: [], finished: 3, bestMs: 4000 });
    expect(faster.levels.master).toEqual(EMPTY_LEVEL_RECORD);
  });
});

describe("recordsAfter", () => {
  it("records nothing while there is no game", () => {
    expect(recordsAfter(EMPTY_RECORDS, game("none"), game("none"))).toBe(EMPTY_RECORDS);
  });

  it("records a start once, then leaves the records alone during play", () => {
    const started = recordsAfter(EMPTY_RECORDS, game("none"), game("playing"));
    expect(started.levels.master).toEqual({ played: ["a"], finished: 0, bestMs: null });
    expect(recordsAfter(started, game("playing"), game("playing", 900))).toBe(started);
    expect(recordsAfter(started, game("playing"), game("lost", 900))).toBe(started);
  });

  it("counts the step into a win, and not a won game opened again", () => {
    const won = recordsAfter(EMPTY_RECORDS, game("playing", 900), game("won", 1000));
    expect(won.levels.master).toEqual({ played: ["a"], finished: 1, bestMs: 1000 });
    expect(recordsAfter(won, game("won", 1000), game("won", 1000))).toBe(won);
  });
});
