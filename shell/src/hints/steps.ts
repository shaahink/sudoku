/** Which step of a hint is on show, and which cells it rings. */

import type { Hint } from "../generated/Hint";
import type { State } from "../generated/State";
import type { Step } from "../generated/Step";

export interface ShownStep {
  readonly step: Step;
  /** From 0. */
  readonly position: number;
  readonly count: number;
}

/** The step at a position, kept inside the chain. Nothing for the other outcomes. */
export function shownStep(hint: Hint | null, position: number): ShownStep | null {
  if (hint?.kind !== "chain") {
    return null;
  }
  const count = hint.steps.length;
  const kept = Math.max(0, Math.min(position, count - 1));
  const step = hint.steps[kept];
  return step === undefined ? null : { step, position: kept, count };
}

/** The cells the step on show cites, each with the candidates to draw in it. */
export function citedCells(hint: Hint | null, position: number): ReadonlyMap<number, number> {
  const pattern = shownStep(hint, position)?.step.pattern ?? [];
  return new Map(pattern.map(({ cell, candidates }) => [cell, candidates]));
}

export interface HintPosition {
  /** The step to show for this state. A hint not seen before starts at its first. */
  at(state: State): number;
  moveTo(position: number): void;
}

/**
 * Shell-only and not saved: after a reload a chain starts at its first step.
 * Ask `at` on every render, so that a hint that went and came back starts again.
 */
export function createHintPosition(): HintPosition {
  let shown = "null";
  let position = 0;
  return {
    at({ hint }) {
      // The state is parsed afresh after each command, so only the text can match.
      const next = JSON.stringify(hint);
      if (next !== shown) {
        shown = next;
        position = 0;
      }
      return position;
    },
    moveTo(next) {
      position = next;
    },
  };
}
