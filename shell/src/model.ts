/**
 * What the shell keeps beside the game, and what one bank line holds
 * (design.md §4 "The bank", §8 "Saving"). Shapes only: the code that reads and
 * writes them is in `persistence/` and `bank/`, and the screens only read them.
 */

/** The levels the MVP ships (D44). The id is the bank file's name. */
export const LEVELS = ["master", "extreme"] as const;
export type LevelId = (typeof LEVELS)[number];

export const LEVEL_NAMES: Readonly<Record<LevelId, string>> = {
  master: "Master",
  extreme: "Extreme",
};

/** `system` follows the phone's setting until she picks one. */
export type ThemeChoice = "system" | "dark" | "light";

/** Stored under `sudoku.settings`. A mode change applies at the next new game or restart. */
export interface Settings {
  readonly v: 1;
  readonly theme: ThemeChoice;
  readonly mistakesOn: boolean;
  /** With mistakes off: a digit already in its row, column or box still shows red. */
  readonly repeatsShown: boolean;
  readonly hintsOn: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  v: 1,
  theme: "system",
  mistakesOn: true,
  repeatsShown: false,
  hintsOn: true,
};

/** Summaries only, never a finished game's state. */
export interface LevelRecord {
  /** Ids of bank puzzles she has started, so none is given twice. */
  readonly played: readonly string[];
  readonly finished: number;
  readonly bestMs: number | null;
}

/** Stored under `sudoku.records`. */
export interface Records {
  readonly v: 1;
  readonly levels: Readonly<Record<LevelId, LevelRecord>>;
}

export const EMPTY_LEVEL_RECORD: LevelRecord = { played: [], finished: 0, bestMs: null };

export const EMPTY_RECORDS: Records = {
  v: 1,
  levels: { master: EMPTY_LEVEL_RECORD, extreme: EMPTY_LEVEL_RECORD },
};

/** One line of `bank/<level>.txt`: `<id> <81 givens> <81 solution digits>`. */
export interface BankPuzzle {
  readonly id: string;
  readonly givens: string;
  readonly solution: string;
}
