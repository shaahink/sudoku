import { describe, expect, it } from "vitest";
import { midGame, NO_GAME, sampleInput, sampleState, SAMPLES, solvedUpTo } from "../dev/samples";
import { DEFAULT_SETTINGS } from "../model";
import { screenIdOf, screenOf } from "./choose";
import type { ScreenInput, ScreenRequest } from "./contract";
import type { Button, Item, Screen } from "./screen";

function shown(input: ScreenInput): Screen {
  const screen = screenOf(input);
  if (screen === null) {
    throw new Error("no screen is showing");
  }
  return screen;
}

function buttonsOf(item: Item): readonly Button[] {
  if (item.kind === "button") {
    return [item.button];
  }
  return item.kind === "choice" ? item.options : [];
}

function requests(screen: Screen): ScreenRequest[] {
  return screen.items.flatMap(buttonsOf).map((button) => button.request);
}

function labels(screen: Screen): string[] {
  return screen.items.flatMap(buttonsOf).map((button) => button.label);
}

function chosen(screen: Screen): Record<string, string[]> {
  const choices = screen.items.filter((item) => item.kind === "choice");
  return Object.fromEntries(
    choices.map(({ label, options }) => [
      label,
      options.filter((option) => option.chosen).map((option) => option.label),
    ]),
  );
}

function tableOf(screen: Screen): readonly (readonly string[])[] {
  return screen.items.find((item) => item.kind === "table")?.rows ?? [];
}

describe("screenIdOf", () => {
  it("follows the game's phase when nothing is open", () => {
    expect(screenIdOf("none", null)).toBe("newGame");
    expect(screenIdOf("playing", null)).toBeNull();
    expect(screenIdOf("paused", null)).toBe("paused");
    expect(screenIdOf("won", null)).toBe("won");
    expect(screenIdOf("lost", null)).toBe("lost");
  });

  it("shows what is open over any phase", () => {
    for (const phase of ["none", "playing", "paused", "won", "lost"] as const) {
      expect(screenIdOf(phase, { kind: "menu" })).toBe("menu");
      expect(screenIdOf(phase, { kind: "needsUpdate" })).toBe("needsUpdate");
    }
  });
});

function menuWith(mistakesOn: boolean): Screen {
  const settings = { ...DEFAULT_SETTINGS, mistakesOn, repeatsShown: true };
  return shown(sampleInput(midGame(), { kind: "menu" }, { settings }));
}

describe("the menu", () => {
  it("offers everything once, in order", () => {
    expect(labels(shown(sampleInput(midGame(), { kind: "menu" })))).toEqual([
      "New game",
      "Restart",
      "Automatic",
      "Dark",
      "Light",
      "On",
      "Off",
      "On",
      "Off",
      "Records",
      "Copy records as text",
    ]);
  });

  it("marks the settings she has", () => {
    const settings = { ...DEFAULT_SETTINGS, theme: "light", mistakesOn: false } as const;
    const menu = shown(sampleInput(midGame(), { kind: "menu" }, { settings }));
    expect(chosen(menu)).toEqual({ Theme: ["Light"], Mistakes: ["Off"], "Repeats in red": ["Off"], Hints: ["On"] });
  });

  it("offers repeats in red only while mistakes are off", () => {
    expect(chosen(menuWith(false))).toMatchObject({ "Repeats in red": ["On"] });
    expect(chosen(menuWith(true))).not.toHaveProperty("Repeats in red");
    expect(requests(menuWith(false))).toContainEqual({ type: "setRepeats", on: false });
  });

  it("shows her settings, not the modes of the game in progress", () => {
    const state = midGame({ mistakesOn: false, hintsOn: false });
    expect(chosen(shown(sampleInput(state, { kind: "menu" })))).toMatchObject({
      Mistakes: ["On"],
      Hints: ["On"],
    });
  });

  it("says when a mode change applies, and names the version", () => {
    const words = shown(sampleInput(midGame(), { kind: "menu" })).items.flatMap((item) =>
      item.kind === "small" ? [item.text] : [],
    );
    expect(words).toEqual([
      "Changes to mistakes and hints apply at the next new game or restart.",
      "Version v0.1.0",
    ]);
  });

  it("asks before a restart, and has none when there is no game", () => {
    const menu = shown(sampleInput(midGame(), { kind: "menu" }));
    expect(requests(menu)).toContainEqual({ type: "open", overlay: { kind: "confirmRestart" } });
    expect(requests(menu)).not.toContainEqual({ type: "restart" });
    expect(labels(shown(sampleInput(NO_GAME, { kind: "menu" })))).not.toContain("Restart");
  });

  it("says how the copy went on the button itself", () => {
    const [done, failed] = (["done", "failed"] as const).map((copy) =>
      labels(shown(sampleInput(midGame(), { kind: "menu", copy }))).at(-1),
    );
    expect(done).toBe("Records copied");
    expect(failed).toBe("The records could not be copied");
  });
});

describe("the new game page", () => {
  it("offers both levels", () => {
    expect(requests(shown(sampleInput(NO_GAME)))).toEqual([
      { type: "newGame", level: "master" },
      { type: "newGame", level: "extreme" },
    ]);
  });

  it("warns that it ends a game only while there is one to end", () => {
    const phases = ["none", "playing", "paused", "won", "lost"] as const;
    const warned = phases.filter((phase) =>
      shown(sampleInput(midGame({ phase }), { kind: "newGame" })).items.some(
        (item) => item.kind === "text",
      ),
    );
    expect(warned).toEqual(["playing", "paused"]);
  });
});

describe("the end screens", () => {
  const won = { phase: "won", answers: solvedUpTo(81), elapsedMs: 1_394_000, mistakes: 2 } as const;

  it("won: her time, her best, and the mistakes when they were on", () => {
    expect(tableOf(shown(sampleInput(sampleState(won))))).toEqual([
      ["Time", "23:14"],
      ["Best Master time", "14:05"],
      ["Mistakes", "2/3"],
    ]);
  });

  it("won: no mistakes line when they were off", () => {
    const rows = tableOf(shown(sampleInput(sampleState({ ...won, mistakesOn: false }))));
    expect(rows.map(([label]) => label)).toEqual(["Time", "Best Master time"]);
  });

  it("won: then a new game or the menu", () => {
    expect(requests(shown(sampleInput(sampleState(won))))).toEqual([
      { type: "newGame", level: "master" },
      { type: "open", overlay: { kind: "menu" } },
    ]);
  });

  it("lost: then a restart, which asks first, or a new game at the same level", () => {
    const lost = shown(sampleInput(midGame({ phase: "lost", level: "extreme", mistakes: 3 })));
    expect(requests(lost)).toEqual([
      { type: "open", overlay: { kind: "confirmRestart" } },
      { type: "newGame", level: "extreme" },
    ]);
  });

  it("asks for a level when the finished game's level is not one it knows", () => {
    const lost = shown(sampleInput(midGame({ phase: "lost", level: "gone" })));
    expect(requests(lost)[1]).toEqual({ type: "open", overlay: { kind: "newGame" } });
  });
});

describe("the other pages", () => {
  it("records: finished and best time for each level", () => {
    expect(tableOf(shown(sampleInput(midGame(), { kind: "records" })))).toEqual([
      ["Level", "Finished", "Best time"],
      ["Master", "12", "14:05"],
      ["Extreme", "0", "None yet"],
    ]);
  });

  it("no puzzles left: names the level and offers only the other one", () => {
    const page = shown(sampleInput(NO_GAME, { kind: "noPuzzlesLeft", level: "extreme", why: "runOut" }));
    expect(page.title).toBe("No Extreme puzzles left");
    expect(requests(page)).toEqual([{ type: "newGame", level: "master" }]);
  });

  it("puzzles not loaded: says nothing has changed and offers the same level again", () => {
    const page = shown(sampleInput(midGame(), { kind: "noPuzzlesLeft", level: "extreme", why: "unavailable" }));
    expect(page.title).toBe("The Extreme puzzles could not be loaded");
    expect(requests(page)).toEqual([{ type: "newGame", level: "extreme" }, { type: "close" }]);
  });

  it("needs updating: a reload is the only thing offered, so nothing overwrites the save", () => {
    const page = shown(sampleInput(NO_GAME, { kind: "needsUpdate" }));
    expect(requests(page)).toEqual([{ type: "reload" }]);
    expect(page.corner).toBeNull();
  });

  it("paused: one control, to resume", () => {
    const page = shown(sampleInput(midGame({ phase: "paused" })));
    expect(requests(page)).toEqual([{ type: "resume" }]);
    expect(page.corner).toBeNull();
  });
});

it("every screen is plainly worded", () => {
  for (const [name, input] of Object.entries(SAMPLES)) {
    const words = JSON.stringify(screenOf(input));
    expect(words, name).not.toMatch(/!|\p{Extended_Pictographic}|oops|great|well done|super|score/iu);
  }
});
