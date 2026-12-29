/** The menu behind the one button, and the records page. */

import { LEVEL_NAMES, LEVELS, type Settings, type ThemeChoice } from "../model";
import type { Overlay, ScreenInput, ScreenRequest } from "./contract";
import { button, small, TO_MENU, type Item, type Screen } from "./screen";
import { bestTime, THEME_NAMES, version, WORDS } from "./words";

const THEMES: readonly ThemeChoice[] = ["system", "dark", "light"];

export function menu(input: ScreenInput): Screen {
  const { settings, state } = input;
  const hasGame = state.phase !== "none";
  return {
    id: "menu",
    place: "page",
    title: WORDS.menu,
    corner: { label: WORDS.close, request: { type: "close" } },
    items: [
      button(WORDS.newGame, { type: "open", overlay: { kind: "newGame" } }),
      ...(hasGame
        ? [button(WORDS.restart, { type: "open", overlay: { kind: "confirmRestart" } })]
        : []),
      ...settingItems(settings),
      button(WORDS.records, { type: "open", overlay: { kind: "records" } }),
      button(copyLabel(input.overlay), { type: "copyRecords" }),
      small(version(input.version)),
    ],
  };
}

function settingItems(settings: Settings): Item[] {
  return [
    {
      kind: "choice",
      label: WORDS.theme,
      options: THEMES.map((theme) => ({
        label: THEME_NAMES[theme],
        request: { type: "setTheme", theme },
        chosen: settings.theme === theme,
      })),
    },
    onOff(WORDS.mistakes, settings.mistakesOn, (on) => ({ type: "setMistakes", on })),
    // With mistakes on, a repeat is already red: there is nothing to choose.
    ...(settings.mistakesOn
      ? []
      : [onOff(WORDS.repeats, settings.repeatsShown, (on) => ({ type: "setRepeats", on }))]),
    onOff(WORDS.hints, settings.hintsOn, (on) => ({ type: "setHints", on })),
    small(WORDS.modesApplyLater),
  ];
}

function onOff(label: string, current: boolean, request: (on: boolean) => ScreenRequest): Item {
  const option = (words: string, on: boolean) => ({
    label: words,
    request: request(on),
    chosen: current === on,
  });
  return { kind: "choice", label, options: [option(WORDS.on, true), option(WORDS.off, false)] };
}

/** The outcome shows on the button itself, so nothing on the page moves. */
function copyLabel(overlay: Overlay | null): string {
  const copy = overlay?.kind === "menu" ? overlay.copy : undefined;
  if (copy === undefined) {
    return WORDS.copyRecords;
  }
  return copy === "done" ? WORDS.copied : WORDS.copyFailed;
}

export function records(input: ScreenInput): Screen {
  const rows = LEVELS.map((level) => {
    const { finished, bestMs } = input.records.levels[level];
    return [LEVEL_NAMES[level], String(finished), bestTime(bestMs)];
  });
  return {
    id: "records",
    place: "page",
    title: WORDS.records,
    corner: TO_MENU,
    items: [
      { kind: "table", headed: true, rows: [[WORDS.level, WORDS.finished, WORDS.bestTime], ...rows] },
    ],
  };
}
