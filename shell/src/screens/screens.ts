/**
 * Everything around the grid: the status band's two buttons and whichever
 * screen is showing. Call `render` with the same data and nothing is touched,
 * so a press in progress is never pulled from under her finger.
 */

import type { View } from "../render/view";
import { buildScreen } from "./build";
import { screenOf } from "./choose";
import type { ScreenHandlers, ScreenInput } from "./contract";
import { installPress } from "./press";
import { TO_MENU } from "./screen";

export interface Screens {
  render(input: ScreenInput): void;
}

export function createScreens(view: View, handlers: ScreenHandlers): Screens {
  installPress(view.pause, () => {
    handlers.request({ type: "pause" });
  });
  installPress(view.menu, () => {
    handlers.request(TO_MENU.request);
  });
  let shown = "null";
  let section: HTMLElement | null = null;

  return {
    render(input) {
      const screen = screenOf(input);
      const next = JSON.stringify(screen);
      if (next === shown) {
        return;
      }
      shown = next;
      section?.remove();
      section = screen === null ? null : buildScreen(screen, view.app, handlers);
    },
  };
}
