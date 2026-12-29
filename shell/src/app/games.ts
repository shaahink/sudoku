/**
 * Starting a game: the next unplayed puzzle of a level, with the modes the
 * settings hold now (design.md §5, "Puzzle choice").
 */

import { loadBank, type BankLoad } from "../bank/load";
import type { Bank } from "../bank/parse";
import { newGameAction, pickPuzzle } from "../bank/pick";
import type { Action } from "../generated/Action";
import type { State } from "../generated/State";
import type { LevelId, Records, Settings } from "../model";

/** `runOut`: every puzzle of the level has been started. `unavailable`: its file could not be used. */
export type StartResult = "started" | "runOut" | "unavailable";

export interface GamesDeps {
  dispatch(action: Action): void;
  state(): State;
  settings(): Settings;
  records(): Records;
  load?: (level: LevelId) => Promise<BankLoad>;
  log(line: string): void;
}

export interface Games {
  start(level: LevelId): Promise<StartResult>;
  /** The same puzzle again, as a new game, so a changed mode applies. */
  restart(): void;
}

type Banks = (level: LevelId) => Promise<Bank | null>;

/** Each level's file is fetched once. Null when it could not be used; the log says why. */
function bankCache(load: (level: LevelId) => Promise<BankLoad>, log: (line: string) => void): Banks {
  const held = new Map<LevelId, Bank>();
  return async (level) => {
    const bank = held.get(level);
    if (bank !== undefined) {
      return bank;
    }
    const loaded = await load(level);
    if (!loaded.ok) {
      log(`bank ${level}: ${loaded.reason}`);
      return null;
    }
    for (const { line, reason } of loaded.bank.problems) {
      log(`bank ${level} line ${line}: ${reason}`);
    }
    held.set(level, loaded.bank);
    return loaded.bank;
  };
}

export function createGames(deps: GamesDeps): Games {
  const bankOf = bankCache(deps.load ?? loadBank, deps.log);

  return {
    async start(level) {
      const bank = await bankOf(level);
      if (bank === null) {
        return "unavailable";
      }
      const picked = pickPuzzle(bank.puzzles, deps.records().levels[level].played);
      if (picked.type === "runOut") {
        return "runOut";
      }
      deps.dispatch(newGameAction(picked.puzzle, level, deps.settings()));
      return "started";
    },
    restart() {
      const { phase, level, puzzleId, givens, solution } = deps.state();
      if (phase === "none") {
        return;
      }
      const { mistakesOn, repeatsShown, hintsOn } = deps.settings();
      const puzzle = { level, puzzleId, givens, solution };
      deps.dispatch({ type: "newGame", ...puzzle, mistakesOn, repeatsShown, hintsOn });
    },
  };
}
