/**
 * Puts her theme choice on the page. The colours are in `theme.css`: without
 * an override the stylesheet follows the phone by itself, live.
 */

import type { ThemeChoice } from "../model";

export type Theme = "dark" | "light";

/** The page background of each theme, for the browser's own bars. Same as `--bg`. */
export const THEME_COLOURS: Readonly<Record<Theme, string>> = {
  dark: "#000000",
  light: "#f5f7f1",
};

export function resolveTheme(choice: ThemeChoice, phone: Theme): Theme {
  return choice === "system" ? phone : choice;
}

export function applyTheme(choice: ThemeChoice, page: Document = document): void {
  if (choice === "system") {
    delete page.documentElement.dataset["theme"];
  } else {
    page.documentElement.dataset["theme"] = choice;
  }
  // The page has one theme-colour tag for each phone setting.
  for (const tag of page.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const phone = tag.getAttribute("media")?.includes("light") ? "light" : "dark";
    tag.content = THEME_COLOURS[resolveTheme(choice, phone)];
  }
}
