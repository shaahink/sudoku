/**
 * What the screens are given and what they ask for. They read no storage, no
 * clock and no engine: `main.ts` hands them data and answers their requests.
 */

import type { State } from "../generated/State";
import type { LevelId, Records, Settings, ThemeChoice } from "../model";

/** What is open over the game. Shell-only: it is not saved. */
export type Overlay =
  /** `copy` says how the last "Copy records" went, once that is known. */
  | { readonly kind: "menu"; readonly copy?: "done" | "failed" }
  | { readonly kind: "newGame" }
  | { readonly kind: "confirmRestart" }
  | { readonly kind: "records" }
  /** No game of this level can start: every puzzle is used, or its file could not be loaded. */
  | { readonly kind: "noPuzzlesLeft"; readonly level: LevelId; readonly why: "runOut" | "unavailable" }
  /** The saved game is from a newer version. Nothing may be played or saved over it. */
  | { readonly kind: "needsUpdate" };

export interface ScreenInput {
  readonly state: State;
  readonly settings: Settings;
  readonly records: Records;
  readonly overlay: Overlay | null;
  /** Which step of the hint on show, from 0. Shell-only: see `hints/steps.ts`. */
  readonly hintStep: number;
  readonly version: string;
}

/** Everything she can ask for outside the board and the two key rows. */
export type ScreenRequest =
  | { readonly type: "open"; readonly overlay: Overlay }
  | { readonly type: "close" }
  | { readonly type: "newGame"; readonly level: LevelId }
  | { readonly type: "restart" }
  | { readonly type: "pause" }
  | { readonly type: "resume" }
  /** Show another step of the hint, from 0. Nothing is sent to the engine, the clock included. */
  | { readonly type: "hintStep"; readonly step: number }
  | { readonly type: "dismissHint" }
  | { readonly type: "setTheme"; readonly theme: ThemeChoice }
  | { readonly type: "setMistakes"; readonly on: boolean }
  | { readonly type: "setRepeats"; readonly on: boolean }
  | { readonly type: "setHints"; readonly on: boolean }
  /** Sent at lift, so the clipboard accepts it as a user action. */
  | { readonly type: "copyRecords" }
  | { readonly type: "reload" };

export interface ScreenHandlers {
  request(request: ScreenRequest): void;
}

/** Whether what is open stays open once a request has been carried out. */
const STAYS_OPEN: Readonly<Record<ScreenRequest["type"], boolean>> = {
  open: true,
  close: false,
  newGame: false,
  restart: false,
  pause: false,
  resume: false,
  hintStep: false,
  dismissHint: false,
  setTheme: true,
  setMistakes: true,
  setRepeats: true,
  setHints: true,
  copyRecords: true,
  reload: true,
};

/** What is open once a request has been carried out. */
export function overlayAfter(overlay: Overlay | null, request: ScreenRequest): Overlay | null {
  if (request.type === "open") {
    return request.overlay;
  }
  return STAYS_OPEN[request.type] ? overlay : null;
}
