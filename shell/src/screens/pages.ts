/** The level choice, the restart question and the two plain messages. */

import { LEVELS } from "../model";
import type { ScreenInput } from "./contract";
import { button, mainButton, small, text, TO_MENU, type Item, type Screen } from "./screen";
import { newGameAt, noPuzzlesLeftDetail, noPuzzlesLeftTitle, version, WORDS } from "./words";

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

export function noPuzzlesLeft({ overlay }: ScreenInput): Screen {
  const ran = overlay?.kind === "noPuzzlesLeft" ? overlay.level : null;
  const others = LEVELS.filter((level) => level !== ran);
  return {
    id: "noPuzzlesLeft",
    place: "page",
    title: ran === null ? "" : noPuzzlesLeftTitle(ran),
    corner: TO_MENU,
    items: [
      ...(ran === null ? [] : [text(noPuzzlesLeftDetail(ran))]),
      ...others.map((level): Item => mainButton(newGameAt(level), { type: "newGame", level })),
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
