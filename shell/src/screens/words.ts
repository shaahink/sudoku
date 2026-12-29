/**
 * Every word she sees on a screen, in one place, so she can read them all.
 * Plain sentences: no exclamation marks, no praise, no emoji.
 */

import { LEVEL_NAMES, LEVELS, type LevelId, type Records, type ThemeChoice } from "../model";
import { formatClock } from "../render/clock";

export const MISTAKES_ALLOWED = 3;
export const HINTS_PER_GAME = 3;

export const WORDS = {
  undo: "Undo",
  erase: "Erase",
  notes: "Notes",
  hint: "Hint",
  on: "On",
  off: "Off",

  menu: "Menu",
  close: "Close",
  cancel: "Cancel",
  back: "Back",
  next: "Next",

  pause: "Pause",
  paused: "Paused",
  resume: "Resume",

  won: "Solved",
  lost: "Three mistakes",
  lostDetail: "This game is over.",
  time: "Time",
  mistakes: "Mistakes",
  repeats: "Repeats in red",

  newGame: "New game",
  newGameEndsThis: "Choosing a level ends the game you are playing.",
  restart: "Restart",
  confirmRestart: "Restart this puzzle?",
  confirmRestartDetail: "This clears your answers and notes and sets the clock back to zero.",

  theme: "Theme",
  hints: "Hints",
  modesApplyLater: "Changes to mistakes and hints apply at the next new game or restart.",

  records: "Records",
  level: "Level",
  finished: "Finished",
  bestTime: "Best time",
  noTime: "None yet",
  copyRecords: "Copy records as text",
  copied: "Records copied",
  copyFailed: "The records could not be copied",

  needsUpdate: "The app needs updating",
  needsUpdateDetail:
    "Your saved game was made by a newer version of this app. It is safe and has not been changed.",
  needsUpdateAction: "Reload the app while you are online to get the newer version.",
  reload: "Reload",
  tryAgain: "Try again",

  notSaving: "This game is not being saved. The phone would not store it.",
  savedGameSetAside: "The saved game could not be read. It has been set aside.",
} as const;

export const THEME_NAMES: Readonly<Record<ThemeChoice, string>> = {
  system: "Automatic",
  dark: "Dark",
  light: "Light",
};

/** The level's name, or the stored id if this version does not know it. */
export function levelName(level: string): string {
  return isLevel(level) ? LEVEL_NAMES[level] : level;
}

export function isLevel(level: string): level is LevelId {
  return (LEVELS as readonly string[]).includes(level);
}

export function newGameAt(level: LevelId): string {
  return `New ${LEVEL_NAMES[level]} game`;
}

export function mistakesCount(mistakes: number): string {
  return `${mistakes}/${MISTAKES_ALLOWED}`;
}

export function hintsLeft(hintsUsed: number): string {
  return `${Math.max(0, HINTS_PER_GAME - hintsUsed)} left`;
}

export function bestAt(level: LevelId): string {
  return `Best ${LEVEL_NAMES[level]} time`;
}

export function noPuzzlesLeftTitle(level: LevelId): string {
  return `No ${LEVEL_NAMES[level]} puzzles left`;
}

export function puzzlesNotLoadedTitle(level: LevelId): string {
  return `The ${LEVEL_NAMES[level]} puzzles could not be loaded`;
}

export function puzzlesNotLoadedDetail(): string {
  return "Nothing has changed. This needs a connection the first time; after that the puzzles are kept on the phone.";
}

export function noPuzzlesLeftDetail(level: LevelId): string {
  return `You have started every ${LEVEL_NAMES[level]} puzzle in this version of the app. More have to be added in an update.`;
}

export function version(name: string): string {
  return `Version ${name}`;
}

export function bestTime(bestMs: number | null): string {
  return bestMs === null ? WORDS.noTime : formatClock(bestMs);
}

/** What "Copy records as text" puts on the clipboard. A level this version does not know keeps its stored id. */
export function recordsText(records: Records): string {
  const levels = Object.entries(records.levels).map(([level, record]) =>
    [
      levelName(level),
      `Puzzles started: ${record.played.length}`,
      `Games finished: ${record.finished}`,
      `Best time: ${bestTime(record.bestMs).toLowerCase()}`,
    ].join("\n"),
  );
  return `${["Sudoku records", ...levels].join("\n\n")}\n`;
}
