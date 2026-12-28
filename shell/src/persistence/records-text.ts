/** Her records as plain text, for the menu's copy action. */

import { LEVEL_NAMES, type LevelRecord, type Records } from "../model";
import { formatClock } from "../render/clock";

export function recordsText(records: Records): string {
  const levels = Object.entries(records.levels).map(([level, record]) =>
    levelText(levelName(level), record),
  );
  return `${["Sudoku records", ...levels].join("\n\n")}\n`;
}

function levelText(name: string, record: LevelRecord): string {
  const best = record.bestMs === null ? "none yet" : formatClock(record.bestMs);
  return [
    name,
    `Puzzles started: ${record.played.length}`,
    `Games finished: ${record.finished}`,
    `Best time: ${best}`,
  ].join("\n");
}

function levelName(level: string): string {
  const names: Readonly<Record<string, string | undefined>> = LEVEL_NAMES;
  return names[level] ?? level;
}
