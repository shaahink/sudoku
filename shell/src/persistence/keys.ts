/** Every name this app stores under, apart from the panel's own switches. */

export const GAME_KEY = "sudoku.game";
export const RECORDS_KEY = "sudoku.records";
export const SETTINGS_KEY = "sudoku.settings";

/** What could not be read, kept so it can be looked at. The latest one only. */
export const CORRUPT_GAME_KEY = "sudoku.corrupt.game";
export const CORRUPT_RECORDS_KEY = "sudoku.corrupt.records";

/** The game as an older version wrote it, copied before its migration is saved. */
export function gameBackupKey(version: number): string {
  return `sudoku.backup.game.v${version}`;
}
