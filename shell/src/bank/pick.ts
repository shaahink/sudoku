/** Which puzzle she gets next, and the command that starts it (design.md §5). */

import type { Action } from "../generated/Action";
import type { BankPuzzle, LevelId, Settings } from "../model";

export type Picked =
  | { readonly type: "picked"; readonly puzzle: BankPuzzle }
  /** She has started every puzzle of this level. The app says so; it never repeats one. */
  | { readonly type: "runOut" };

/** The first unplayed puzzle in file order. The file is already in random order. */
export function pickPuzzle(puzzles: readonly BankPuzzle[], played: readonly string[]): Picked {
  const seen = new Set(played);
  const puzzle = puzzles.find((candidate) => !seen.has(candidate.id));
  return puzzle === undefined ? { type: "runOut" } : { type: "picked", puzzle };
}

/** The modes are taken from the settings now and stay fixed for this game. */
export function newGameAction(puzzle: BankPuzzle, level: LevelId, settings: Settings): Action {
  return {
    type: "newGame",
    level,
    puzzleId: puzzle.id,
    givens: puzzle.givens,
    solution: puzzle.solution,
    mistakesOn: settings.mistakesOn,
    repeatsShown: settings.repeatsShown,
    hintsOn: settings.hintsOn,
  };
}
