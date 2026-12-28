import { describe, expect, it } from "vitest";
import { SAMPLE_RECORDS } from "../dev/samples";
import { EMPTY_RECORDS } from "../model";
import { overlayAfter, type Overlay } from "./contract";
import { bestTime, hintsLeft, levelName, mistakesCount, recordsText } from "./words";

describe("the text for numbers", () => {
  it("counts mistakes out of three and hints down from three", () => {
    expect([0, 1, 3].map(mistakesCount)).toEqual(["0/3", "1/3", "3/3"]);
    expect([0, 2, 3, 4].map(hintsLeft)).toEqual(["3 left", "1 left", "0 left", "0 left"]);
  });

  it("writes a best time, or says there is none", () => {
    expect(bestTime(3_725_000)).toBe("1:02:05");
    expect(bestTime(0)).toBe("0:00");
    expect(bestTime(null)).toBe("None yet");
  });

  it("names a level, and falls back to the stored id", () => {
    expect(levelName("extreme")).toBe("Extreme");
    expect(levelName("level-9")).toBe("level-9");
  });
});

describe("recordsText", () => {
  it("is one line for each level", () => {
    expect(recordsText(SAMPLE_RECORDS)).toBe(
      "Sudoku records\nMaster: finished 12, best time 14:05\nExtreme: finished 0, best time none yet",
    );
  });

  it("works before she has finished anything", () => {
    expect(recordsText(EMPTY_RECORDS)).toContain("Master: finished 0, best time none yet");
  });
});

describe("overlayAfter", () => {
  const menu: Overlay = { kind: "menu" };

  it("opens what was asked for", () => {
    expect(overlayAfter(menu, { type: "open", overlay: { kind: "records" } })).toEqual({ kind: "records" });
  });

  it("goes back to the game after anything that acts on it", () => {
    expect(overlayAfter(menu, { type: "close" })).toBeNull();
    expect(overlayAfter({ kind: "newGame" }, { type: "newGame", level: "master" })).toBeNull();
    expect(overlayAfter({ kind: "confirmRestart" }, { type: "restart" })).toBeNull();
    expect(overlayAfter(null, { type: "pause" })).toBeNull();
    expect(overlayAfter(null, { type: "resume" })).toBeNull();
  });

  it("stays in the menu while she changes a setting", () => {
    expect(overlayAfter(menu, { type: "setTheme", theme: "dark" })).toBe(menu);
    expect(overlayAfter(menu, { type: "setMistakes", on: false })).toBe(menu);
    expect(overlayAfter(menu, { type: "setHints", on: false })).toBe(menu);
    expect(overlayAfter(menu, { type: "copyRecords" })).toBe(menu);
  });
});
