/**
 * SKELETON. The game key alone, read and written whole. The records and
 * settings keys, the backup before a migration and the corrupt-save handling
 * of design.md §8 are not built yet.
 *
 * Every storage call is wrapped: a refused read or write is reported, not
 * lost in silence.
 */

const GAME_KEY = "sudoku.game";

export function readGame(report: (message: string) => void): string | null {
  try {
    return localStorage.getItem(GAME_KEY);
  } catch (error) {
    report(`storage read refused: ${String(error)}`);
    return null;
  }
}

export function writeGame(json: string, report: (message: string) => void): void {
  try {
    localStorage.setItem(GAME_KEY, json);
  } catch (error) {
    report(`storage write refused: ${String(error)}`);
  }
}
