/**
 * Fixed data for the gallery and the screen tests. The only grid is the
 * public-domain puzzle in `bank/fixed.ts`.
 */

import { FIXED_PUZZLE } from "../bank/fixed";
import type { Hint } from "../generated/Hint";
import type { State } from "../generated/State";
import { DEFAULT_SETTINGS, type Records } from "../model";
import { digitAt } from "../render/cell-paint";
import type { Overlay, ScreenInput } from "../screens/contract";
import HINTS from "./hint-samples.json";

const PUZZLE = FIXED_PUZZLE.type === "newGame" ? FIXED_PUZZLE : null;
const GIVENS = PUZZLE?.givens ?? "";
const SOLUTION = PUZZLE?.solution ?? "";
const CELLS = Array.from({ length: 81 }, (_, index) => index);

export const SAMPLE_VERSION = "v0.1.0";

export function sampleState(changes: Partial<State> = {}): State {
  return {
    v: 1,
    phase: "playing",
    level: "master",
    puzzleId: PUZZLE?.puzzleId ?? "",
    givens: GIVENS,
    solution: SOLUTION,
    answers: "0".repeat(81),
    notes: CELLS.map(() => 0),
    selected: null,
    notesMode: false,
    mistakesOn: true,
    repeatsShown: false,
    hintsOn: true,
    mistakes: 0,
    hintsUsed: 0,
    elapsedMs: 0,
    lastMs: null,
    undo: [],
    hint: null,
    ...changes,
  };
}

export const NO_GAME: State = sampleState({
  phase: "none",
  level: "",
  givens: "0".repeat(81),
  solution: "0".repeat(81),
});

/** `answers` with one cell changed. */
export function withAnswer(answers: string, index: number, digit: number): string {
  return answers.slice(0, index) + String(digit) + answers.slice(index + 1);
}

/** The right digit in every open cell before `end`. */
export function solvedUpTo(end: number): string {
  return CELLS.map((index) =>
    index < end && digitAt(GIVENS, index) === 0 ? digitAt(SOLUTION, index) : 0,
  ).join("");
}

/** A game some way in: answers, one of them wrong, notes and a step to undo. */
export function midGame(changes: Partial<State> = {}): State {
  const answers = withAnswer(solvedUpTo(30), 38, 9);
  return sampleState({
    answers,
    // Every note she might have: the digits not yet seen from that cell.
    notes: CELLS.map((index) => openDigits(index, GIVENS, answers)),
    mistakes: 1,
    hintsUsed: 1,
    elapsedMs: 754_000,
    undo: [{ changes: [] }],
    ...changes,
  });
}

function openDigits(index: number, givens: string, answers: string): number {
  if (digitAt(givens, index) + digitAt(answers, index) > 0) {
    return 0;
  }
  const seen = CELLS.filter((other) => meets(index, other)).map(
    (other) => digitAt(givens, other) || digitAt(answers, other),
  );
  return [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .filter((digit) => !seen.includes(digit))
    .reduce((notes, digit) => notes | (1 << (digit - 1)), 0);
}

function meets(a: number, b: number): boolean {
  return Math.floor(a / 9) === Math.floor(b / 9) || a % 9 === b % 9 || boxOf(a) === boxOf(b);
}

function boxOf(index: number): number {
  return Math.floor(index / 27) * 3 + Math.floor((index % 9) / 3);
}

export const SAMPLE_RECORDS: Records = {
  v: 1,
  levels: {
    master: { played: ["a", "b", "c"], finished: 12, bestMs: 845_000 },
    extreme: { played: [], finished: 0, bestMs: null },
  },
};

export function sampleInput(
  state: State,
  overlay: Overlay | null = null,
  changes: Partial<ScreenInput> = {},
): ScreenInput {
  return {
    state,
    overlay,
    hintStep: 0,
    settings: DEFAULT_SETTINGS,
    records: SAMPLE_RECORDS,
    version: SAMPLE_VERSION,
    ...changes,
  };
}

export type HintName = keyof typeof HINTS;

/**
 * A board with a hint on show, exactly as the engine gave it: a native test
 * asks for each again. For a pair, pointing or claiming, whose steps place
 * nothing, it is the shortest chain that starts with one.
 */
export function hintState(name: HintName, changes: Partial<State> = {}): State {
  // The samples are saves from before `repeatsShown`, which the engine reads as off.
  const state = { ...HINTS[name], repeatsShown: false } as State;
  const notes = CELLS.map((index) => openDigits(index, state.givens, state.answers));
  return { ...state, notes, elapsedMs: 754_000, undo: [{ changes: [] }], ...changes };
}

function hintInput(name: HintName, hintStep = 0, changes: Partial<State> = {}): ScreenInput {
  return sampleInput(hintState(name, changes), null, { hintStep });
}

function outcomeInput(hint: Hint, mistakesOn = true): ScreenInput {
  return sampleInput(midGame({ hint, mistakesOn, mistakes: 0 }));
}

const finished = { answers: solvedUpTo(81), elapsedMs: 1_394_000, undo: [] };

/** One entry for each picture in the gallery. */
export const SAMPLES: Readonly<Record<string, ScreenInput>> = {
  play: sampleInput(midGame({ selected: 40 })),
  "play-notes-mode": sampleInput(midGame({ selected: 37, notesMode: true })),
  "play-digit-selected": sampleInput(midGame({ selected: 4 })),
  "play-wrong-selected": sampleInput(midGame({ selected: 38 })),
  "play-modes-off": sampleInput(
    sampleState({ mistakesOn: false, hintsOn: false, level: "extreme", selected: 0 }),
  ),
  "play-repeats": sampleInput(
    midGame({
      mistakesOn: false,
      repeatsShown: true,
      mistakes: 0,
      answers: withAnswer(solvedUpTo(30), 38, 5),
      selected: 38,
    }),
  ),
  "play-widest-numbers": sampleInput(
    midGame({ level: "extreme", mistakes: 2, hintsUsed: 3, elapsedMs: 45_296_000, undo: [] }),
  ),
  paused: sampleInput(midGame({ phase: "paused" })),
  won: sampleInput(sampleState({ phase: "won", mistakes: 1, ...finished })),
  "won-mistakes-off": sampleInput(sampleState({ phase: "won", mistakesOn: false, ...finished })),
  lost: sampleInput(midGame({ phase: "lost", mistakes: 3, selected: 38 })),
  menu: sampleInput(midGame(), { kind: "menu" }),
  "menu-mistakes-off": sampleInput(midGame(), { kind: "menu" }, {
    settings: { ...DEFAULT_SETTINGS, mistakesOn: false, repeatsShown: true },
  }),
  "menu-copied": sampleInput(NO_GAME, { kind: "menu", copy: "done" }),
  "new-game": sampleInput(midGame(), { kind: "newGame" }),
  "first-run": sampleInput(NO_GAME),
  "confirm-restart": sampleInput(midGame(), { kind: "confirmRestart" }),
  records: sampleInput(midGame(), { kind: "records" }),
  "no-puzzles-left": sampleInput(midGame(), { kind: "noPuzzlesLeft", level: "master", why: "runOut" }),
  "puzzles-not-loaded": sampleInput(midGame(), {
    kind: "noPuzzlesLeft",
    level: "extreme",
    why: "unavailable",
  }),
  "needs-update": sampleInput(NO_GAME, { kind: "needsUpdate" }),
  "hint-hidden-single": hintInput("hiddenSingle"),
  "hint-naked-single": hintInput("nakedSingle"),
  "hint-pointing": hintInput("pointing"),
  "hint-pointing-last": hintInput("pointing", 1),
  "hint-claiming": hintInput("claiming"),
  "hint-naked-pair": hintInput("nakedPair"),
  "hint-hidden-pair": hintInput("hiddenPair"),
  "hint-long-first": hintInput("nineSteps"),
  "hint-long-middle": hintInput("nineSteps", 4),
  "hint-long-last": hintInput("nineSteps", 8),
  "hint-selected": hintInput("nineSteps", 8, { selected: 26 }),
  "hint-selected-notes-mode": hintInput("nineSteps", 8, { selected: 26, notesMode: true }),
  "hint-stuck": outcomeInput({ kind: "stuck" }),
  "hint-solved": outcomeInput({ kind: "solved" }),
  "hint-board-wrong": outcomeInput({ kind: "boardWrong" }, false),
};
