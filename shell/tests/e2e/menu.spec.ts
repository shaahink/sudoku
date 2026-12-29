import { expect, test, type Page } from "@playwright/test";
import {
  answersExcept,
  at,
  button,
  cell,
  clockTicks,
  enter,
  grid,
  notesIn,
  open,
  openCells,
  openMenu,
  option,
  pause,
  puzzle,
  reload,
  right,
  savedGame,
  screen,
  setHidden,
  START,
  state,
  tapButton,
  tapOn,
  timeIs,
  TOOL,
  wrong,
} from "./game";
import { tapCell, tapTool } from "./touch";

const FIRST = puzzle("master", 0);
const OPEN = openCells(FIRST);
const clock = (page: Page) => page.locator(".clock");

/** Some answers, some notes: a board with something to lose. */
function midGame(changes: Parameters<typeof savedGame>[0] = {}) {
  const left = OPEN.slice(20);
  const notes = Array.from({ length: 81 }, (_, index) => (left.includes(index) ? 0b11 : 0));
  return savedGame({ answers: answersExcept(FIRST, left), notes, selected: at(left, 0), ...changes });
}

test("a pause takes the digits off the page and stops the clock; resume puts everything back", async ({ page }) => {
  await open(page, { game: midGame() });
  const before = await grid(page);
  await timeIs(page, 10_000);
  await expect(clock(page)).toHaveText("0:10");
  await pause(page);
  expect(await page.locator(".board").textContent()).toBe("");
  await expect(page.locator(".cell.selected, .cell.peer")).toHaveCount(0);
  await expect(page.locator(".digits")).toBeHidden();

  await timeIs(page, 25_000);
  await clockTicks(page);
  await expect(clock(page)).toHaveText("0:10");
  // A tap on the covered grid is not a way round the pause.
  await tapCell(page, 0);
  expect(await page.locator(".board").textContent()).toBe("");

  await tapButton(page, "Resume");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).toBe(before);
  expect(await notesIn(page, at(OPEN, 30))).toBe("12");
  await expect(cell(page, at(OPEN, 20))).toHaveClass(/selected/);
  await timeIs(page, 28_000);
  await expect(clock(page)).toHaveText("0:13");
});

test("a pause holds through the menu and through leaving the app", async ({ page }) => {
  await open(page, { game: midGame() });
  await timeIs(page, 10_000);
  await pause(page);
  await openMenu(page);
  await tapButton(page, "Close");
  await expect(screen(page, "paused")).toBeVisible();
  await setHidden(page, true);
  await setHidden(page, false);
  await timeIs(page, 40_000);
  await clockTicks(page);
  await expect(clock(page)).toHaveText("0:10");
  expect(await page.locator(".board").textContent()).toBe("");
});

test("the theme changes at once and is kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, { game: midGame() });
  const background = () => page.locator(".app").evaluate((app) => getComputedStyle(app).backgroundColor);
  const light = await background();
  expect(light).not.toBe("rgb(0, 0, 0)");

  await openMenu(page);
  await tapOn(page, option(page, "Theme", "Dark"));
  expect(await background()).toBe("rgb(0, 0, 0)");
  await expect(option(page, "Theme", "Dark")).toHaveAttribute("aria-pressed", "true");
  await expect(option(page, "Theme", "Automatic")).toHaveAttribute("aria-pressed", "false");
  await reload(page);
  expect(await background()).toBe("rgb(0, 0, 0)");

  await openMenu(page);
  await tapOn(page, option(page, "Theme", "Automatic"));
  expect(await background()).toBe(light);
  await tapOn(page, option(page, "Theme", "Light"));
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await background()).toBe(light);
});

async function turnOff(page: Page, label: "Mistakes" | "Hints"): Promise<void> {
  await openMenu(page);
  await tapOn(page, option(page, label, "Off"));
  await expect(option(page, label, "Off")).toHaveAttribute("aria-pressed", "true");
}

test("turning mistakes off leaves this game alone and applies after a restart", async ({ page }) => {
  const [first, second] = [at(OPEN, 0), at(OPEN, 1)];
  await open(page, { game: savedGame() });
  await turnOff(page, "Mistakes");
  await tapButton(page, "Close");
  await enter(page, first, wrong(FIRST.solution, first));
  await expect(cell(page, first)).toHaveClass(/wrong/);
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 1/3");

  await openMenu(page);
  await tapButton(page, "Restart");
  await tapButton(page, "Restart");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).toBe(FIRST.givens);
  await expect(page.locator(".mistakes")).toHaveText("");
  await enter(page, second, wrong(FIRST.solution, second));
  await expect(cell(page, second)).toHaveClass(/answer/);
});

test("with mistakes off she can ask for repeats in red: no count, and no end to the tries", async ({ page }) => {
  // Cell 0 sees a given 5, 1 and 6. 3 is wrong there too, but repeats nothing.
  const [first, second] = [at(OPEN, 0), at(OPEN, 1)];
  await open(page, { game: savedGame() });
  await openMenu(page);
  await expect(option(page, "Repeats in red", "On")).toHaveCount(0);
  await tapOn(page, option(page, "Mistakes", "Off"));
  await tapOn(page, option(page, "Repeats in red", "On"));
  await expect(option(page, "Repeats in red", "On")).toHaveAttribute("aria-pressed", "true");
  await tapButton(page, "Restart");
  await tapButton(page, "Restart");
  await expect(page.locator(".screen")).toHaveCount(0);

  for (const digit of [5, 1, 6, 5]) {
    await enter(page, first, digit);
    await expect(cell(page, first)).toHaveClass(/wrong/);
  }
  await expect(page.locator(".app")).toHaveAttribute("data-phase", "playing");
  await expect(page.locator(".mistakes")).toHaveText("");
  await enter(page, first, 3);
  await expect(cell(page, first)).toHaveClass(/answer/);

  // Her own two answers in one row: both are red until one changes.
  await enter(page, second, 3);
  await expect(page.locator(".cell.wrong")).toHaveCount(2);
  await reload(page);
  await expect(page.locator(".cell.wrong")).toHaveCount(2);
  await enter(page, second, right(FIRST.solution, second));
  await expect(page.locator(".cell.wrong")).toHaveCount(0);
});

test("turning hints off leaves this game alone and applies to the next new game", async ({ page }) => {
  await open(page, { game: savedGame() });
  const hintKey = page.locator(".tool").nth(TOOL.hint);
  await turnOff(page, "Hints");
  await tapButton(page, "Close");
  await expect(hintKey).toBeVisible();
  await tapTool(page, TOOL.hint);
  await expect(screen(page, "hint")).toBeVisible();

  await openMenu(page);
  await tapButton(page, "New game");
  await tapButton(page, "New Master game");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).not.toBe(FIRST.givens);
  await expect(hintKey).toBeHidden();
  await tapTool(page, TOOL.hint);
  expect((await state(page)).hint).toBeNull();
});

test("restart asks first, and saying no changes nothing", async ({ page }) => {
  await open(page, { game: midGame({ mistakes: 1, hintsUsed: 1, elapsedMs: 90_000 }) });
  const before = await state(page);
  const board = await grid(page);
  await openMenu(page);
  await tapButton(page, "Restart");
  await expect(screen(page, "confirmRestart")).toBeVisible();
  expect(await state(page)).toEqual({ ...before, lastMs: null });
  await tapButton(page, "Cancel");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).toBe(board);
  expect(await state(page)).toEqual(before);

  await openMenu(page);
  await tapButton(page, "Restart");
  await tapButton(page, "Restart");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await state(page)).toEqual(savedGame({ lastMs: START }));
});

test("the clock stands still while the menu and its pages are open", async ({ page }) => {
  await open(page, { game: midGame() });
  await timeIs(page, 10_000);
  await openMenu(page);
  await timeIs(page, 20_000);
  await tapOn(page, option(page, "Theme", "Dark"));
  await timeIs(page, 30_000);
  await tapButton(page, "Records");
  await timeIs(page, 40_000);
  await tapButton(page, "Menu");
  await tapButton(page, "New game");
  await timeIs(page, 50_000);
  await tapButton(page, "Menu");
  await clockTicks(page);
  await expect(clock(page)).toHaveText("0:10");
  await tapButton(page, "Close");
  await timeIs(page, 55_000);
  await expect(clock(page)).toHaveText("0:15");
});

test("time with the app hidden is not counted", async ({ page }) => {
  await open(page, { game: midGame() });
  await timeIs(page, 10_000);
  await setHidden(page, true);
  await timeIs(page, 70_000);
  await clockTicks(page);
  await expect(clock(page)).toHaveText("0:10");
  await setHidden(page, false);
  await timeIs(page, 75_000);
  await expect(clock(page)).toHaveText("0:15");
});

test("coming back while the menu is open does not start the clock", async ({ page }) => {
  await open(page, { game: midGame() });
  await timeIs(page, 10_000);
  await openMenu(page);
  await setHidden(page, true);
  await timeIs(page, 60_000);
  await setHidden(page, false);
  await expect(screen(page, "menu")).toBeVisible();
  await timeIs(page, 80_000);
  await clockTicks(page);
  await expect(clock(page)).toHaveText("0:10");
  await tapButton(page, "Close");
  await timeIs(page, 85_000);
  await expect(clock(page)).toHaveText("0:15");
});

test("time with the app killed is not counted, even if it never heard that it was hidden", async ({ page }) => {
  await open(page, { game: midGame({ elapsedMs: 10_000, lastMs: START - 3_600_000 }) });
  await timeIs(page, 5000);
  await expect(clock(page)).toHaveText("0:15");
});

test("the first screen has a menu too, with no game to restart", async ({ page }) => {
  await open(page);
  await tapButton(page, "Menu");
  await expect(screen(page, "menu")).toBeVisible();
  await expect(button(page, "Restart")).toHaveCount(0);
  await tapOn(page, option(page, "Mistakes", "Off"));
  await tapButton(page, "Close");
  await tapButton(page, "New Master game");
  await expect(page.locator(".screen")).toHaveCount(0);
  await expect(page.locator(".mistakes")).toHaveText("");
  await enter(page, at(OPEN, 0), right(FIRST.solution, at(OPEN, 0)));
  await expect(cell(page, at(OPEN, 0))).toHaveClass(/answer/);
});
