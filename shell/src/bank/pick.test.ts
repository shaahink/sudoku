import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../model";
import { newGameAction, pickPuzzle } from "./pick";
import { SAMPLE } from "./sample-lines";

const [first, second, third] = SAMPLE;

describe("pickPuzzle", () => {
  it("takes the first unplayed puzzle in file order", () => {
    expect(pickPuzzle(SAMPLE, [])).toEqual({ type: "picked", puzzle: first });
    expect(pickPuzzle(SAMPLE, [first.id])).toEqual({ type: "picked", puzzle: second });
    expect(pickPuzzle(SAMPLE, [second.id])).toEqual({ type: "picked", puzzle: first });
    expect(pickPuzzle(SAMPLE, [second.id, first.id])).toEqual({ type: "picked", puzzle: third });
  });

  it("gives each puzzle once and then says the level has run out", () => {
    const played: string[] = [];
    for (let next = pickPuzzle(SAMPLE, played); next.type === "picked"; ) {
      expect(played).not.toContain(next.puzzle.id);
      played.push(next.puzzle.id);
      next = pickPuzzle(SAMPLE, played);
    }
    expect(played).toEqual(SAMPLE.map((puzzle) => puzzle.id));
    expect(pickPuzzle(SAMPLE, played)).toEqual({ type: "runOut" });
  });

  it("ignores played ids that are no longer in the file", () => {
    expect(pickPuzzle([first], ["gone", "also-gone"])).toEqual({ type: "picked", puzzle: first });
  });
});

describe("newGameAction", () => {
  it("carries the puzzle, the level and the two modes as they are set now", () => {
    const settings = { ...DEFAULT_SETTINGS, mistakesOn: true, hintsOn: false };
    expect(newGameAction(second, "extreme", settings)).toEqual({
      type: "newGame",
      level: "extreme",
      puzzleId: second.id,
      givens: second.givens,
      solution: second.solution,
      mistakesOn: true,
      repeatsShown: false,
      hintsOn: false,
    });
    const other = { ...settings, mistakesOn: false, repeatsShown: true, hintsOn: true };
    expect(newGameAction(second, "extreme", other)).toMatchObject({ mistakesOn: false, repeatsShown: true, hintsOn: true });
  });
});
