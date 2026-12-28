/**
 * What shows when the game is paused, won or lost. None of these covers a
 * grid she can still read: the pause hides it on purpose, and the two end
 * screens sit below it, where the keys no longer do anything.
 */

import { formatClock } from "../render/clock";
import type { ScreenInput } from "./contract";
import { button, mainButton, text, TO_MENU, type Item, type Screen } from "./screen";
import { bestAt, bestTime, isLevel, mistakesCount, newGameAt, WORDS } from "./words";

export function paused(): Screen {
  return {
    id: "paused",
    place: "board",
    title: WORDS.paused,
    corner: null,
    items: [mainButton(WORDS.resume, { type: "resume" })],
  };
}

export function won(input: ScreenInput): Screen {
  const { state, records } = input;
  const rows = [[WORDS.time, formatClock(state.elapsedMs)]];
  if (isLevel(state.level)) {
    rows.push([bestAt(state.level), bestTime(records.levels[state.level].bestMs)]);
  }
  if (state.mistakesOn) {
    rows.push([WORDS.mistakes, mistakesCount(state.mistakes)]);
  }
  return {
    id: "won",
    place: "below",
    title: WORDS.won,
    corner: null,
    items: [
      { kind: "table", headed: false, rows },
      nextGame(state.level),
      button(WORDS.menu, TO_MENU.request),
    ],
  };
}

export function lost({ state }: ScreenInput): Screen {
  return {
    id: "lost",
    place: "below",
    title: WORDS.lost,
    corner: null,
    items: [
      text(WORDS.lostDetail),
      // It asks first: this button is where the digit that lost the game was.
      button(WORDS.restart, { type: "open", overlay: { kind: "confirmRestart" } }),
      nextGame(state.level),
    ],
  };
}

/** Another at the same level in one tap. Another level is in the menu. */
function nextGame(level: string): Item {
  return isLevel(level)
    ? mainButton(newGameAt(level), { type: "newGame", level })
    : mainButton(WORDS.newGame, { type: "open", overlay: { kind: "newGame" } });
}
