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
  /** True when what is stored is not what this page last read or wrote: another page has played on. */
  changedElsewhere(): boolean;
}

export function createGameSlot(storage: GuardedStorage): GameSlot {
  return new StoredGame(storage);
}

class StoredGame implements GameSlot {
  private saved: string | null = null;
  /** The text this page last saw in storage or put there. */
  private known: string | null = null;
  private readable = false;
  private blocked: string | null = "the saved game has not been checked yet";

  constructor(private readonly storage: GuardedStorage) {}

  read(): string | null {
    const read = this.storage.read(GAME_KEY);
    this.readable = read.ok;
    this.saved = read.ok ? read.text : null;
    this.known = this.saved;
    return this.saved;
  }

  settle(report: LoadReport): LoadOutcome {
    const plan = planLoad(this.saved, report);
    const done = perform(plan.steps, this.storage);
    this.blocked = blockAfter(plan.outcome, done, this.readable);
    if (plan.outcome === "startedClean" && done) {
      this.known = null;
    }
    return plan.outcome;
  }

  write(json: string): boolean {
    if (this.blocked !== null) {
      this.storage.note("write", GAME_KEY, this.blocked);
      return false;
    }
    const stored = this.storage.write(GAME_KEY, json);
    if (stored) {
      this.known = json;
    }
    return stored;
  }

  changedElsewhere(): boolean {
    if (!this.readable) {
      return false;
    }
    const now = this.storage.read(GAME_KEY);
    return now.ok && now.text !== this.known;
  }
}

/** Why nothing may be written over what is stored, or null when a new game may be. */
function blockAfter(outcome: LoadOutcome, done: boolean, readable: boolean): string | null {
  if (outcome === "needsUpdate") {
    return "the saved game is from a newer version";
  }
  // The bad save is still where it was, and the next write would be the end of it.
  if (outcome === "startedClean" && !done) {
    return "the saved game could not be set aside";
  }
  // A game may be there that could not be read, so it is not replaced.
  return readable ? null : "the saved game could not be read";
}

/**
 * Stops at the first refusal, so a save that could not be copied is not
 * removed. False when a step was refused.
 */
function perform(steps: readonly StorageStep[], storage: GuardedStorage): boolean {
  for (const step of steps) {
    const done =
      step.do === "write" ? storage.write(step.key, step.text) : storage.remove(step.key);
    if (!done) {
      return false;
    }
  }
  return true;
}
