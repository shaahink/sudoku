/**
 * Reads the text of `bank/<level>.txt`: `<id> <81 givens> <81 solution digits>`
 * on each line. A line that is not exactly that never becomes a puzzle.
 */

import type { BankPuzzle } from "../model";

export interface BankProblem {
  /** Counted from 1, as an editor shows it. */
  readonly line: number;
  readonly reason: string;
}

export interface Bank {
  /** In file order. */
  readonly puzzles: readonly BankPuzzle[];
  readonly problems: readonly BankProblem[];
}

const CELLS = 81;

export function parseBank(text: string): Bank {
  const puzzles: BankPuzzle[] = [];
  const problems: BankProblem[] = [];
  const ids = new Set<string>();
  for (const [index, line] of linesOf(text).entries()) {
    const puzzle = parseLine(line);
    if (typeof puzzle === "string") {
      problems.push({ line: index + 1, reason: puzzle });
    } else if (ids.has(puzzle.id)) {
      problems.push({ line: index + 1, reason: `the id ${puzzle.id} is already used` });
    } else {
      ids.add(puzzle.id);
      puzzles.push(puzzle);
    }
  }
  return { puzzles, problems };
}

function linesOf(text: string): string[] {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === "") {
    lines.pop();
  }
  return lines;
}

/** The puzzle, or what is wrong with the line. */
function parseLine(line: string): BankPuzzle | string {
  if (line === "") {
    return "the line is blank";
  }
  const [, id, givens, solution] = /^(\S+) (\S+) (\S+)$/.exec(line) ?? [];
  if (id === undefined || givens === undefined || solution === undefined) {
    return "expected an id, the givens and the solution, with one space between";
  }
  return (
    gridProblem("givens", givens, /^[0-9]*$/) ??
    gridProblem("solution", solution, /^[1-9]*$/) ??
    disagreement(givens, solution) ?? { id, givens, solution }
  );
}

function gridProblem(name: string, grid: string, allowed: RegExp): string | null {
  if (grid.length !== CELLS) {
    return `${name}: ${grid.length} characters, not ${CELLS}`;
  }
  return allowed.test(grid) ? null : `${name}: a character that is not allowed`;
}

function disagreement(givens: string, solution: string): string | null {
  const at = [...givens].findIndex((given, cell) => given !== "0" && given !== solution[cell]);
  return at === -1 ? null : `the solution disagrees with the given in cell ${at + 1}`;
}
