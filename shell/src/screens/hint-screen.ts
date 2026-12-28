/**
 * The hint on show: one step at a time, in the spare space under the digit
 * keys, so it covers neither the cells it is about nor the keys she answers
 * with (D41). The buttons are at the bottom, away from the digits, and Next
 * stays where it is from step to step.
 */

import type { State } from "../generated/State";
import type { Hint } from "../generated/Hint";
import { shownStep, type ShownStep } from "../hints/steps";
import { explain, OUTCOMES, restsOn, stepTitle } from "../hints/words";
import type { ScreenInput } from "./contract";
import { small, text, type Button, type Item, type Screen } from "./screen";
import { WORDS } from "./words";

const CLOSE: Button = { label: WORDS.close, request: { type: "dismissHint" } };

/** Only in play: a pause hides the grid, and the words would give it away. */
export function hasHint(state: State): boolean {
  return state.phase === "playing" && state.hint !== null;
}

export function hint({ state, hintStep }: ScreenInput): Screen {
  const shown = shownStep(state.hint, hintStep);
  return {
    id: "hint",
    place: "spare",
    title: shown !== null && shown.count > 1 ? stepTitle(shown.position, shown.count) : WORDS.hint,
    corner: null,
    items: shown === null ? outcome(state.hint) : reasoning(shown),
  };
}

function outcome(shown: Hint | null): readonly Item[] {
  const words = shown === null || shown.kind === "chain" ? "" : OUTCOMES[shown.kind];
  return [text(words), { kind: "row", buttons: [CLOSE] }];
}

function reasoning({ step, position, count }: ShownStep): readonly Item[] {
  const follows = restsOn(step);
  return [
    text(explain(step)),
    ...(follows === "" ? [] : [small(follows)]),
    { kind: "row", buttons: count > 1 ? [CLOSE, ...moves(position, count)] : [CLOSE] },
  ];
}

/** Back and Next, each in its own place, which is left empty at either end. */
function moves(position: number, count: number): readonly (Button | null)[] {
  const move = (label: string, step: number): Button | null =>
    step < 0 || step >= count ? null : { label, request: { type: "hintStep", step } };
  return [move(WORDS.back, position - 1), move(WORDS.next, position + 1)];
}
