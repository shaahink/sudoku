/**
 * What storage must do once the engine has read the saved game (design.md §8,
 * "Loading"). The decision only; `game-slot.ts` carries it out.
 */

import type { Loaded } from "../generated/Loaded";
import { CORRUPT_GAME_KEY, GAME_KEY, gameBackupKey } from "./keys";

export type LoadReport = Pick<Loaded, "migratedFrom" | "problem">;

export type StorageStep =
  | { readonly do: "write"; readonly key: string; readonly text: string }
  | { readonly do: "remove"; readonly key: string };

/** `needsUpdate`: a newer build wrote the save, and nothing may replace it. */
export type LoadOutcome = "ready" | "startedClean" | "needsUpdate";

export interface LoadPlan {
  /** In order. A step that fails stops the ones after it. */
  readonly steps: readonly StorageStep[];
  readonly outcome: LoadOutcome;
}

const READY: LoadPlan = { steps: [], outcome: "ready" };

export function planLoad(saved: string | null, report: LoadReport): LoadPlan {
  if (saved === null) {
    return READY;
  }
  switch (report.problem) {
    case "newerVersion":
      return { steps: [], outcome: "needsUpdate" };
    case "unreadable":
    case "inconsistent":
      return {
        steps: [
          { do: "write", key: CORRUPT_GAME_KEY, text: saved },
          { do: "remove", key: GAME_KEY },
        ],
        outcome: "startedClean",
      };
    case null:
      return report.migratedFrom === null ? READY : backUp(saved, report.migratedFrom);
  }
}

function backUp(saved: string, version: number): LoadPlan {
  return {
    steps: [{ do: "write", key: gameBackupKey(version), text: saved }],
    outcome: "ready",
  };
}
