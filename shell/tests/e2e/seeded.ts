import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

/**
 * A game of the fixture puzzle, as the engine saved it (25 givens, nothing
 * entered). Tests of play start from it, so they do not depend on which
 * puzzle the bank gives first. If the save format moves on, this file is an
 * old save and loading it is the migration at work.
 */
const game = readFileSync(
  fileURLToPath(new URL("./fixtures/fixed-game.json", import.meta.url)),
  "utf8",
).trim();

/** Only when nothing is saved, so a reload keeps what the test did. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript((saved) => {
      if (localStorage.getItem("sudoku.game") === null) {
        localStorage.setItem("sudoku.game", saved);
      }
    }, game);
    await use(page);
  },
});

export { expect } from "@playwright/test";
