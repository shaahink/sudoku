/**
 * An ordinary control: the press shows at finger-down, it acts at lift, and
 * sliding off before lifting cancels it (design.md §6 rules 1 and 3).
 */

import { installSurface } from "../touch/touch-layer";

export function installPress(control: HTMLElement, act: () => void): () => void {
  const show = (pressed: boolean): void => {
    control.classList.toggle("pressed", pressed);
  };
  return installSurface(control, () => 0, {
    onDown() {
      show(true);
    },
    onMove(_index, over) {
      show(over);
    },
    onUp(_index, committed) {
      show(false);
      if (committed) {
        act();
      }
    },
    onCancel() {
      show(false);
    },
  });
}
