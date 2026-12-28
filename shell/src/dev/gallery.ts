/**
 * Every screen from fixed data, for looking at. Not part of the app: nothing
 * under `src/` imports it and `index.html` does not load it.
 *
 * `/dev/gallery.html` shows them all. `?screen=menu&theme=dark` shows one.
 * Either way the insets of a phone are filled in, since a desktop has none.
 */

import "../touch/touch-layer.css";
import "../render/theme.css";
import "../render/layout.css";
import "../screens/screens.css";

import type { ThemeChoice } from "../model";
import { formatClock } from "../render/clock";
import { applyTheme } from "../render/theme";
import { createView } from "../render/view";
import { createScreens } from "../screens/screens";
import { SAMPLES } from "./samples";

function showOne(root: HTMLElement, name: string, theme: ThemeChoice): void {
  const input = SAMPLES[name];
  if (input === undefined) {
    root.textContent = `No sample called ${name}`;
    return;
  }
  document.documentElement.style.setProperty("--safe-top", "62px");
  document.documentElement.style.setProperty("--safe-bottom", "34px");
  applyTheme(theme);
  const view = createView(root);
  view.render(input.state, input.hintStep);
  view.clock.textContent = formatClock(input.state.elapsedMs);
  createScreens(view, { request() {} }).render(input);
}

function showAll(root: HTMLElement): void {
  document.body.style.cssText = "position: static; overflow: auto; touch-action: auto";
  for (const name of Object.keys(SAMPLES)) {
    for (const theme of ["dark", "light"]) {
      const frame = document.createElement("iframe");
      frame.src = `?screen=${name}&theme=${theme}`;
      frame.title = `${name}, ${theme}`;
      frame.width = "402";
      frame.height = "874";
      root.append(frame);
    }
  }
}

const root = document.getElementById("app");
const asked = new URLSearchParams(location.search);
const screen = asked.get("screen");
if (root !== null) {
  if (screen === null) {
    showAll(root);
  } else {
    showOne(root, screen, asked.get("theme") === "light" ? "light" : "dark");
  }
}
