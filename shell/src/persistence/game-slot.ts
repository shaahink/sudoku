/**
 * The saved game in storage: read once at start-up, settled once the engine
 * has judged it, then written after every command. The text is the engine's
 * and is never parsed or rebuilt here.
 */

import type { GuardedStorage } from "./guarded-storage";
import { GAME_KEY } from "./keys";
import { planLoad, type LoadOutcome, type LoadReport, type StorageStep } from "./load-plan";

export interface GameSlot {
  /** The stored text, or null when there is none or it could not be read. */
  read(): string | null;
  /** Takes what `load` said about that text. Until then every write is refused. */
  settle(report: LoadReport): LoadOutcome;
  /** False when the game was not stored. */
  write(json: string): boolean;
}

export function createGameSlot(storage: GuardedStorage): GameSlot {
  let saved: string | null = null;
  let readable = false;
  let blocked: string | null = "the saved game has not been checked yet";

  return {
    read() {
      const read = storage.read(GAME_KEY);
      readable = read.ok;
      saved = read.ok ? read.text : null;
      return saved;
    },
    settle(report) {
      const plan = planLoad(saved, report);
      perform(plan.steps, storage);
      if (plan.outcome === "needsUpdate") {
        blocked = "the saved game is from a newer version";
      } else {
        // A game may be there that could not be read, so it is not replaced.
        blocked = readable ? null : "the saved game could not be read";
      }
      return plan.outcome;
    },
    write(json) {
      if (blocked !== null) {
        storage.note("write", GAME_KEY, blocked);
        return false;
      }
      return storage.write(GAME_KEY, json);
    },
  };
}

/** Stops at the first refusal, so a save that could not be copied is not removed. */
function perform(steps: readonly StorageStep[], storage: GuardedStorage): void {
  for (const step of steps) {
    const done =
      step.do === "write" ? storage.write(step.key, step.text) : storage.remove(step.key);
    if (!done) {
      return;
    }
  }
}
