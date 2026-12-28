/** The level choice, the restart question and the two plain messages. */

import { LEVELS } from "../model";
import type { ScreenInput } from "./contract";
import { button, mainButton, small, text, TO_MENU, type Item, type Screen } from "./screen";
import {
  newGameAt,
  noPuzzlesLeftDetail,
  noPuzzlesLeftTitle,
  puzzlesNotLoadedDetail,
  puzzlesNotLoadedTitle,
  version,
  WORDS,
} from "./words";

export function newGame({ state }: ScreenInput): Screen {
  const inPlay = state.phase === "playing" || state.phase === "paused";
  return {
    id: "newGame",
    place: "page",
    title: WORDS.newGame,
    corner: TO_MENU,
    items: [
      ...(inPlay ? [text(WORDS.newGameEndsThis)] : []),
      ...LEVELS.map((level) => mainButton(newGameAt(level), { type: "newGame", level })),
    ],
  };
}

export function confirmRestart(): Screen {
  return {
    id: "confirmRestart",
    place: "page",
    title: WORDS.confirmRestart,
    corner: null,
    items: [
      text(WORDS.confirmRestartDetail),
      mainButton(WORDS.restart, { type: "restart" }),
      button(WORDS.cancel, { type: "close" }),
    ],
  };
}

/** Every puzzle of a level is used, or its file could not be loaded. Her game stays under it. */
export function noPuzzlesLeft({ overlay }: ScreenInput): Screen {
  if (overlay?.kind !== "noPuzzlesLeft") {
    return { id: "noPuzzlesLeft", place: "page", title: "", corner: TO_MENU, items: [] };
  }
  const { level, why } = overlay;
  if (why === "unavailable") {
    return {
      id: "noPuzzlesLeft",
      place: "page",
      title: puzzlesNotLoadedTitle(level),
      corner: TO_MENU,
      items: [
        text(puzzlesNotLoadedDetail()),
        mainButton(WORDS.tryAgain, { type: "newGame", level }),
        button(WORDS.cancel, { type: "close" }),
      ],
    };
  }
  const others = LEVELS.filter((other) => other !== level);
  return {
    id: "noPuzzlesLeft",
    place: "page",
    title: noPuzzlesLeftTitle(level),
    corner: TO_MENU,
    items: [
      text(noPuzzlesLeftDetail(level)),
      ...others.map((other): Item => mainButton(newGameAt(other), { type: "newGame", level: other })),
    ],
  };
}

/** No way out but a reload: a new game would be saved over the one it protects. */
export function needsUpdate(input: ScreenInput): Screen {
  return {
    id: "needsUpdate",
    place: "page",
    title: WORDS.needsUpdate,
    corner: null,
    items: [
      text(WORDS.needsUpdateDetail),
      text(WORDS.needsUpdateAction),
      mainButton(WORDS.reload, { type: "reload" }),
      small(version(input.version)),
    ],
  };
}
