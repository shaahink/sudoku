/**
 * How a press on a key becomes a command. This is the entry options table:
 * D23 lives here today, and D31, D32 and D36 are added here if she picks
 * them. The reducer never asks how she chose (design.md §5, Commands).
 */

import type { Action } from "../generated/Action";

export interface EntryOptions {
  /** D23: a digit or tool key acts when the finger lands, or when it lifts. */
  readonly commitOn: "down" | "up";
}

/** Lift, as the iOS keyboard does: sliding off a key before lifting cancels it. */
export const DEFAULT_ENTRY: EntryOptions = { commitOn: "up" };

export type KeyRow = "tools" | "digits";

const TOOL_ACTIONS: readonly Action[] = [
  { type: "undo" },
  { type: "erase" },
  { type: "toggleNotesMode" },
  { type: "requestHint" },
];

/** The command a key sends. The notes mode decides what a plain digit means. */
export function actionFor(row: KeyRow, index: number, notesMode: boolean): Action | null {
  if (row === "tools") {
    return TOOL_ACTIONS[index] ?? null;
  }
  if (index < 0 || index > 8) {
    return null;
  }
  return { type: "enter", digit: index + 1, kind: notesMode ? "note" : "answer" };
}

/**
 * Whether a key acts at this moment of the press. `onTile` is whether the
 * finger is on the key it pressed: at lift, sliding off cancels.
 */
export function commits(moment: "down" | "up", options: EntryOptions, onTile: boolean): boolean {
  return moment === options.commitOn && (moment === "down" || onTile);
}
