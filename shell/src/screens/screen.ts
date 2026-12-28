/** The shape of one screen, as plain data. `build.ts` turns it into elements. */

import type { Overlay, ScreenRequest } from "./contract";
import { WORDS } from "./words";

export type ScreenId = Overlay["kind"] | "paused" | "hint" | "won" | "lost";

/**
 * `page` covers everything, `board` covers the grid, `below` stands in for the
 * two key rows, `spare` takes the space under them and covers nothing.
 */
export type Place = "page" | "board" | "below" | "spare";

export interface Button {
  readonly label: string;
  readonly request: ScreenRequest;
}

export interface Option extends Button {
  readonly chosen: boolean;
}

export type Item =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "small"; readonly text: string }
  | { readonly kind: "button"; readonly button: Button; readonly main: boolean }
  /** Buttons side by side in equal columns. `null` keeps a column empty. */
  | { readonly kind: "row"; readonly buttons: readonly (Button | null)[] }
  | { readonly kind: "choice"; readonly label: string; readonly options: readonly Option[] }
  /** The first row holds the column names when `headed`. */
  | { readonly kind: "table"; readonly headed: boolean; readonly rows: readonly (readonly string[])[] };

export interface Screen {
  readonly id: ScreenId;
  readonly place: Place;
  readonly title: string;
  /** The way out in the corner, on pages that have one. */
  readonly corner: Button | null;
  readonly items: readonly Item[];
}

export const TO_MENU: Button = {
  label: WORDS.menu,
  request: { type: "open", overlay: { kind: "menu" } },
};

export function text(words: string): Item {
  return { kind: "text", text: words };
}

export function small(words: string): Item {
  return { kind: "small", text: words };
}

export function button(label: string, request: ScreenRequest): Item {
  return { kind: "button", button: { label, request }, main: false };
}

/** A button for the likeliest next step. */
export function mainButton(label: string, request: ScreenRequest): Item {
  return { kind: "button", button: { label, request }, main: true };
}
