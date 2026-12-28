/** Wires the three surfaces to commands. The only file that knows both. */

import type { Action } from "../generated/Action";
import type { State } from "../generated/State";
import type { View } from "../render/view";
import { cellIndexAt, keyIndexAt } from "../touch/grid-hit";
import {
  guardMagnifier,
  installSurface,
  PressGroup,
  type SurfaceHandlers,
} from "../touch/touch-layer";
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
  // One group, so two thumbs on the board and the keys are taken in the order they landed.
  const fingers = new PressGroup();
  const removers = [
    installBoard(deps, fingers),
    installKeys(deps, fingers, { row: "tools", count: 4 }),
    installKeys(deps, fingers, { row: "digits", count: 9 }),
  ];
  return () => {
    removers.forEach((remove) => {
      remove();
    });
  };
}

/** Selecting a cell acts at finger-down (rule 2). */
function installBoard(deps: InputDeps, fingers: PressGroup): () => void {
  const handlers = {
    onDown(index: number, event: PointerEvent) {
      deps.onPress(event);
      deps.dispatch({ type: "selectCell", cell: index });
    },
    onUp() {},
  };
  return installSurface(deps.view.board, cellIndexAt, handlers, fingers);
}

interface Keys {
  readonly row: KeyRow;
  readonly count: number;
}

function installKeys(deps: InputDeps, fingers: PressGroup, { row, count }: Keys): () => void {
  const fire = (index: number): void => {
    const action = actionFor(row, index, deps.state().notesMode);
    if (action !== null) {
      deps.dispatch(action);
    }
  };
  const handlers: SurfaceHandlers = {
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
  };
  return installSurface(deps.view[row], (x, _y, box) => keyIndexAt(x, box, count), handlers, fingers);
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
