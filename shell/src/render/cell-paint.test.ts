import { describe, expect, it } from "vitest";
import type { State } from "../generated/State";
import { digitAt, paintOf } from "./cell-paint";

const GIVENS = "000050000000206000064000390045000810000020000000107000053000980090804060100030004";
const SOLUTION = "921453678378296145564781392245369817617528439839147256453672981792814563186935724";

function state(changes: Partial<State> = {}): State {
  return {
    v: 1,
    phase: "playing",
    level: "master",
    puzzleId: "00011fedd787",
    givens: GIVENS,
    solution: SOLUTION,
    answers: "0".repeat(81),
    notes: Array.from({ length: 81 }, () => 0),
    selected: null,
    notesMode: false,
    mistakesOn: false,
    repeatsShown: false,
    hintsOn: false,
    mistakes: 0,
    hintsUsed: 0,
    elapsedMs: 0,
    lastMs: null,
    undo: [],
    hint: null,
    ...changes,
  };
}

function withAnswer(index: number, digit: number): string {
  return "0".repeat(index) + String(digit) + "0".repeat(80 - index);
}

/** How a digit in cell 0 looks when repeats show red. */
function kindWithRepeatsShown(digit: number): string {
  return paintOf(state({ answers: withAnswer(0, digit), repeatsShown: true }), 0).kind;
}

describe("digitAt", () => {
  it("reads a digit or 0 for empty", () => {
    expect(digitAt(GIVENS, 4)).toBe(5);
    expect(digitAt(GIVENS, 0)).toBe(0);
  });
});

describe("paintOf", () => {
  it("shows a given as a given", () => {
    expect(paintOf(state(), 4)).toEqual({ digit: 5, kind: "given", notes: 0, mark: "" });
  });

  it("shows her notes in an empty cell", () => {
    const notes = Array.from({ length: 81 }, () => 0);
    notes[0] = 0b100000010;
    expect(paintOf(state({ notes }), 0)).toEqual({ digit: 0, kind: "empty", notes: 0b100000010, mark: "" });
  });

  it("shows every answer as an answer when mistakes are off, right or wrong", () => {
    expect(paintOf(state({ answers: withAnswer(0, 9) }), 0).kind).toBe("answer");
    expect(paintOf(state({ answers: withAnswer(0, 1) }), 0).kind).toBe("answer");
  });

  it("shows a wrong answer as wrong only when mistakes are on", () => {
    expect(paintOf(state({ answers: withAnswer(0, 1), mistakesOn: true }), 0).kind).toBe("wrong");
    expect(paintOf(state({ answers: withAnswer(0, 9), mistakesOn: true }), 0).kind).toBe("answer");
  });

  it("shows a repeat in red when she asked for that, whichever house it is in", () => {
    // Cell 0 sees a given 5 in its row, 1 in its column and 6 in its box.
    expect([5, 1, 6].map(kindWithRepeatsShown)).toEqual(["wrong", "wrong", "wrong"]);
    // 9 is right; 3 is wrong but repeats nothing, and nothing says so.
    expect([9, 3].map(kindWithRepeatsShown)).toEqual(["answer", "answer"]);
  });

  it("shows both of her answers in red when they repeat each other, and never a given", () => {
    const shown = state({ answers: `9090${"0".repeat(77)}`, repeatsShown: true });
    expect([0, 2].map((index) => paintOf(shown, index).kind)).toEqual(["wrong", "wrong"]);
    const onGiven = state({ answers: withAnswer(0, 5), repeatsShown: true });
    expect(paintOf(onGiven, 4).kind).toBe("given");
  });

  it("marks the selected cell and its row, column and box, and nothing else", () => {
    const selected = state({ selected: 40 });
    expect(paintOf(selected, 40).mark).toBe("selected");
    expect(paintOf(selected, 36).mark).toBe("peer");
    expect(paintOf(selected, 4).mark).toBe("peer");
    expect(paintOf(selected, 30).mark).toBe("peer");
    expect(paintOf(selected, 0).mark).toBe("");
    const marked = Array.from({ length: 81 }, (_, index) => paintOf(selected, index).mark);
    expect(marked.filter((mark) => mark === "peer")).toHaveLength(20);
  });

  it("gives a cell holding the same digit as the selected one no mark of its own", () => {
    // Cell 4 holds a given 5. Cell 46 is outside its row, column and box.
    const answers = withAnswer(46, 5);
    expect(paintOf(state({ answers, selected: 4 }), 46).mark).toBe("");
  });
});
