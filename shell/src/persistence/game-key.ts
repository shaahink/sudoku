/**
 * The game key read and written whole, with no regard to what `load` said.
 * `main.ts` still calls these two; `game-slot.ts` replaces them.
 */

import { createGuardedStorage, problemLine, type GuardedStorage } from "./guarded-storage";
import { GAME_KEY } from "./keys";

export function readGame(report: (message: string) => void): string | null {
  const read = reporting(report).read(GAME_KEY);
  return read.ok ? read.text : null;
}

export function writeGame(json: string, report: (message: string) => void): void {
  reporting(report).write(GAME_KEY, json);
}

function reporting(report: (message: string) => void): GuardedStorage {
  return createGuardedStorage(
    () => localStorage,
    (problem) => {
      report(problemLine(problem));
    },
  );
}
