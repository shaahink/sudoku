/** Wires the three surfaces to commands. The only file that knows both. */

import type { Action } from "../generated/Action";
import type { State } from "../generated/State";
import type { View } from "../render/view";
import { cellIndexAt, keyIndexAt } from "../touch/grid-hit";
import { guardMagnifier, installSurface } from "../touch/touch-layer";
import { actionFor, commits, type EntryOptions, type KeyRow } from "./entry";

export interface InputDeps {
  readonly view: View;
  state(): State;
  dispatch(action: Action): void;
  options(): EntryOptions;
  /** Every finger-down, for the touch-to-paint reading on the panel. */
  onPress(event: PointerEvent): void;
}

/** Returns the function that removes every listener. */
export function installInput(deps: InputDeps): () => void {
  const removers = [installBoard(deps), installKeys(deps, "tools", 4), installKeys(deps, "digits", 9)];
  return () => {
    removers.forEach((remove) => {
      remove();
    });
  };
}

/** Selecting a cell acts at finger-down (rule 2). */
function installBoard(deps: InputDeps): () => void {
  return installSurface(deps.view.board, cellIndexAt, {
    onDown(index, event) {
      deps.onPress(event);
      deps.dispatch({ type: "selectCell", cell: index });
    },
    onUp() {},
  });
}

function installKeys(deps: InputDeps, row: KeyRow, count: number): () => void {
  const fire = (index: number): void => {
    const action = actionFor(row, index, deps.state().notesMode);
    if (action !== null) {
      deps.dispatch(action);
    }
  };
  return installSurface(deps.view[row], (x, _y, box) => keyIndexAt(x, box, count), {
    onDown(index, event) {
      deps.onPress(event);
      deps.view.setPressed(row, index, true);
      if (commits("down", deps.options(), true)) {
        fire(index);
      }
    },
    onMove(index, over) {
      // At lift, the press shows only while lifting would still commit it.
      if (deps.options().commitOn === "up") {
        deps.view.setPressed(row, index, over);
      }
    },
    onUp(index, onTile) {
      deps.view.setPressed(row, index, false);
      if (commits("up", deps.options(), onTile)) {
        fire(index);
      }
    },
    onCancel(index) {
      deps.view.setPressed(row, index, false);
    },
  });
}

/** The magnifier guard on all three surfaces. Returns the function that removes it. */
export function installGuards(view: View): () => void {
  const removers = [view.board, view.tools, view.digits].map(guardMagnifier);
  return () => {
    removers.forEach((remove) => {
      remove();
    });
  };
}
