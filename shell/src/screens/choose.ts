/** Which screen shows, for the game's phase and whatever she has open. Pure. */

import type { Phase } from "../generated/Phase";
import type { Overlay, ScreenInput } from "./contract";
import { lost, paused, won } from "./game-screens";
import { hasHint, hint } from "./hint-screen";
import { menu, records } from "./menu-screens";
import { confirmRestart, needsUpdate, newGame, noPuzzlesLeft } from "./pages";
import type { Screen, ScreenId } from "./screen";

const OF_PHASE: Readonly<Record<Phase, ScreenId | null>> = {
  // No game yet: the first thing she sees is the choice of level.
  none: "newGame",
  playing: null,
  paused: "paused",
  won: "won",
  lost: "lost",
};

const SCREENS: Readonly<Record<ScreenId, (input: ScreenInput) => Screen>> = {
  menu,
  newGame,
  confirmRestart,
  records,
  noPuzzlesLeft,
  needsUpdate,
  paused,
  hint,
  won,
  lost,
};

/** An open page wins over what the game itself would show. */
export function screenIdOf(phase: Phase, overlay: Overlay | null): ScreenId | null {
  return overlay?.kind ?? OF_PHASE[phase];
}

export function screenOf(input: ScreenInput): Screen | null {
  const id = screenIdOf(input.state.phase, input.overlay) ?? (hasHint(input.state) ? "hint" : null);
  return id === null ? null : SCREENS[id](input);
}
