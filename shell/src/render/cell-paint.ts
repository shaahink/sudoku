/**
 * What one cell should look like, worked out from the state. Pure, so it is
 * unit-tested without a page.
 *
 * Only the selected cell with its row, column and box, and the cells the hint on
 * show cites, are marked. There is no
 * matching-digit tint and no bold matching note (design.md §6, "What is never
 * drawn"). A repeated digit is red only when she asked for that (D46).
 */

import type { State } from "../generated/State";

export interface CellPaint {
  /** 0 for a cell with no digit. */
  readonly digit: number;
  /** `cited`: the hint on show is about this cell. */
  readonly kind: "given" | "answer" | "wrong" | "empty" | "cited";
  /** Her notes, or a cited cell's candidates, as a nine-bit set. Always 0 with a digit. */
  readonly notes: number;
  readonly mark: "selected" | "peer" | "";
}

/** A cell with nothing in it and nothing marked. The whole grid while paused. */
export const EMPTY_PAINT: CellPaint = { digit: 0, kind: "empty", notes: 0, mark: "" };

/** The digit at a cell of an 81-character grid, or 0 when it is empty. */
export function digitAt(grid: string, index: number): number {
  return grid.charCodeAt(index) - 48;
}

/** `candidates` is given only for a cell the hint on show cites. */
export function paintOf(state: State, index: number, candidates?: number): CellPaint {
  const mark = markOf(state.selected, index);
  if (candidates !== undefined) {
    // In place of her notes, or of a red digit, which the hint takes as empty.
    return { digit: 0, kind: "cited", notes: candidates, mark };
  }
  const given = digitAt(state.givens, index);
  if (given !== 0) {
    return { digit: given, kind: "given", notes: 0, mark };
  }
  const answer = digitAt(state.answers, index);
  if (answer === 0) {
    return { digit: 0, kind: "empty", notes: state.notes[index] ?? 0, mark };
  }
  return { digit: answer, kind: showsRed(state, index, answer) ? "wrong" : "answer", notes: 0, mark };
}

/**
 * With mistakes on, a digit that is not the solution's. With them off, at most
 * a digit that repeats, so that trying digits never gives an answer away.
 */
function showsRed(state: State, index: number, answer: number): boolean {
  if (state.mistakesOn) {
    return answer !== digitAt(state.solution, index);
  }
  return state.repeatsShown && isRepeated(state, index, answer);
}

function isRepeated({ givens, answers }: State, index: number, digit: number): boolean {
  for (let other = 0; other < 81; other += 1) {
    const holds = digitAt(givens, other) === digit || digitAt(answers, other) === digit;
    if (holds && other !== index && sharesHouse(index, other)) {
      return true;
    }
  }
  return false;
}

function markOf(selected: number | null, index: number): CellPaint["mark"] {
  if (selected === null) {
    return "";
  }
  if (selected === index) {
    return "selected";
  }
  return sharesHouse(selected, index) ? "peer" : "";
}

function sharesHouse(a: number, b: number): boolean {
  const sameRow = Math.floor(a / 9) === Math.floor(b / 9);
  const sameColumn = a % 9 === b % 9;
  return sameRow || sameColumn || boxOf(a) === boxOf(b);
}

function boxOf(index: number): number {
  return Math.floor(index / 27) * 3 + Math.floor((index % 9) / 3);
}

/** Two paints with the same signature look the same. */
export function signature(paint: CellPaint): string {
  return `${paint.digit}|${paint.kind}|${paint.notes}|${paint.mark}`;
}
