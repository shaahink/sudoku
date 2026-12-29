/** Her settings, under `sudoku.settings`. */

import { DEFAULT_SETTINGS, type Settings, type ThemeChoice } from "../model";
import type { GuardedStorage } from "./guarded-storage";
import { isNewer, parseFields, type Parsed } from "./json";
import { openKept, type KeptValue } from "./kept-value";
import { SETTINGS_KEY } from "./keys";

const THEMES: readonly ThemeChoice[] = ["system", "dark", "light"];

export function openSettings(storage: GuardedStorage): KeptValue<Settings> {
  return openKept(storage, {
    key: SETTINGS_KEY,
    fallback: DEFAULT_SETTINGS,
    parse: parseSettings,
  });
}

/** Each field that is missing or not allowed takes its default; the rest are kept. */
export function parseSettings(text: string): Parsed<Settings> {
  const fields = parseFields(text);
  if (fields === null) {
    return { value: DEFAULT_SETTINGS, condition: "damaged" };
  }
  if (isNewer(fields, DEFAULT_SETTINGS.v)) {
    return { value: DEFAULT_SETTINGS, condition: "newer" };
  }
  const theme = THEMES.find((allowed) => allowed === fields["theme"]);
  const value: Settings = {
    v: DEFAULT_SETTINGS.v,
    theme: theme ?? DEFAULT_SETTINGS.theme,
    mistakesOn: flag(fields["mistakesOn"], DEFAULT_SETTINGS.mistakesOn),
    repeatsShown: flag(fields["repeatsShown"], DEFAULT_SETTINGS.repeatsShown),
    hintsOn: flag(fields["hintsOn"], DEFAULT_SETTINGS.hintsOn),
  };
  const sound = Object.entries(value).every(([name, used]) => fields[name] === used);
  return { value, condition: sound ? "sound" : "damaged" };
}

function flag(stored: unknown, fallback: boolean): boolean {
  return typeof stored === "boolean" ? stored : fallback;
}
