/** What the four tool keys show for a state. Pure. */

import type { State } from "../generated/State";
import { HINTS_PER_GAME, hintsLeft, WORDS } from "../screens/words";

export interface ToolKey {
  readonly label: string;
  /** The line under the label: the notes mode, or the hints left. */
  readonly detail: string;
  /** `absent` keeps the key's place in the row and draws nothing in it. */
  readonly look: "ready" | "on" | "unavailable" | "absent";
}

/** In the order of the keys: undo, erase, notes, hint. */
export function toolKeys(state: State): readonly ToolKey[] {
  return [
    { label: WORDS.undo, detail: "", look: state.undo.length > 0 ? "ready" : "unavailable" },
    { label: WORDS.erase, detail: "", look: "ready" },
    {
      label: WORDS.notes,
      detail: state.notesMode ? WORDS.on : WORDS.off,
      look: state.notesMode ? "on" : "ready",
    },
    hintKey(state),
  ];
}

function hintKey(state: State): ToolKey {
  if (!state.hintsOn) {
    return { label: WORDS.hint, detail: "", look: "absent" };
  }
  const look = state.hintsUsed < HINTS_PER_GAME ? "ready" : "unavailable";
  return { label: WORDS.hint, detail: hintsLeft(state.hintsUsed), look };
}
