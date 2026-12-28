import { expect, test, type Page } from "@playwright/test";
import {
  answersExcept,
  at,
  beforeHint,
  button,
  enter,
  grid,
  open,
  openCells,
  pause,
  puzzle,
  reload,
  right,
  savedGame,
  screen,
  setHidden,
  state,
  stored,
  tapButton,
  timeIs,
  TOOL,
  wrong,
} from "./game";
import { tapCell, tapDigit, tapTool } from "./touch";

const FIRST = puzzle("master", 0);
const OPEN = openCells(FIRST);

/** Everything she can see, as text: the bands, each cell and its notes, the screen on show. */
function picture(page: Page): Promise<unknown> {
  return page.evaluate(() => {
    return {
      bands: [".level", ".mistakes", ".clock", ".tools"].map(
        (selector) => document.querySelector(selector)?.textContent,
      ),
      looks: [...document.querySelectorAll<HTMLElement>(".tool, .app")].map((one) => JSON.stringify(one.dataset)),
      cells: [...document.querySelectorAll(".cell")].map((one) => `${one.className} ${one.textContent}`),
      screens: [...document.querySelectorAll<HTMLElement>(".screen")].map(
        (one) => `${one.dataset["screen"]}: ${one.textContent}`,
      ),
    };
  });
}

/** The clock's own mark moves on at each load; nothing else may. */
async function survivesReload(page: Page): Promise<void> {
  const seen = await picture(page);
  const kept = await state(page);
  await reload(page);
  expect(await picture(page)).toEqual(seen);
  expect({ ...(await state(page)), lastMs: null }).toEqual({ ...kept, lastMs: null });
}

test("a game in play with notes, a red digit and a hint up survives a reload", async ({ page }) => {
  await open(page, { game: beforeHint("nineSteps") });
  const { givens, answers, solution } = beforeHint("nineSteps");
  const empty = [...givens].flatMap((given, index) => (given === "0" && answers[index] === "0" ? [index] : []));
  await enter(page, at(empty, 0), wrong(solution, at(empty, 0)));
  await tapTool(page, TOOL.notes);
  await tapCell(page, at(empty, 4));
  await tapDigit(page, 2);
  await tapDigit(page, 9);
  await timeIs(page, 95_000);
  await tapTool(page, TOOL.hint);
  await expect(screen(page, "hint")).toBeVisible();
  await survivesReload(page);

  // What she could undo before, she still can.
  await tapTool(page, TOOL.undo);
  await tapTool(page, TOOL.undo);
  await tapTool(page, TOOL.undo);
  expect((await state(page)).undo).toEqual(beforeHint("nineSteps").undo);
  expect((await state(page)).answers).toBe(answers);
});

test("a paused game is still paused after a reload, with no digit on the page", async ({ page }) => {
  await open(page, { game: savedGame({ answers: answersExcept(FIRST, OPEN.slice(9)) }) });
  const board = await grid(page);
  await timeIs(page, 20_000);
  await pause(page);
  await survivesReload(page);
  expect(await page.locator(".board").textContent()).toBe("");
  await tapButton(page, "Resume");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).toBe(board);
});

test("a won game shows the same solved screen after a reload, and is counted once", async ({ page }) => {
  const last = at(OPEN, 0);
  await open(page, { game: savedGame({ answers: answersExcept(FIRST, [last]), elapsedMs: 600_000 }) });
  await enter(page, last, right(FIRST.solution, last));
  await expect(screen(page, "won")).toBeVisible();
  const kept = await stored(page, "sudoku.records");
  await survivesReload(page);
  await expect(screen(page, "won")).toBeVisible();
  expect(await stored(page, "sudoku.records")).toBe(kept);
});

test("a lost game is still lost after a reload", async ({ page }) => {
  const last = at(OPEN, 0);
  await open(page, { game: savedGame({ mistakes: 2 }) });
  await enter(page, last, wrong(FIRST.solution, last));
  await expect(screen(page, "lost")).toBeVisible();
  await survivesReload(page);
  await expect(screen(page, "lost")).toBeVisible();
});

for (const [what, text] of [
  ["with more in it", JSON.stringify({ ...savedGame(), v: 2, mood: "calm" }, null, 3)],
  ["of an unknown shape", '{"v":99, "board":[ 1,2 ]}'],
] as const) {
  test(`a save from a newer version, ${what}, is left as it is and the app says it needs updating`, async ({
    page,
  }) => {
    await open(page, { game: text });
    await expect(screen(page, "needsUpdate")).toContainText("The app needs updating");
    // Where the board and the keys would be. The Reload button is above all of them.
    const reloadButton = await button(page, "Reload").boundingBox();
    expect((reloadButton?.y ?? 0) + (reloadButton?.height ?? 0)).toBeLessThan(300);
    for (const y of [350, 450, 560, 620, 700, 850]) {
      await page.touchscreen.tap(200, y);
    }
    await setHidden(page, true);
    await setHidden(page, false);
    expect(await stored(page, "sudoku.game")).toBe(text);

    const reloaded = page.waitForEvent("load");
    await tapButton(page, "Reload");
    await reloaded;
    await expect(screen(page, "needsUpdate")).toBeVisible();
    expect(await stored(page, "sudoku.game")).toBe(text);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(["sudoku.game"]);
  });
}

for (const [what, text] of [
  ["will not parse", '{"v":1,"phase":"playing"'],
  ["contradicts itself", JSON.stringify(savedGame({ mistakes: 1, mistakesOn: false }))],
] as const) {
  test(`a save that ${what} is set aside, and she starts at the choice of level`, async ({ page }) => {
    await open(page, { game: text });
    await expect(screen(page, "newGame")).toBeVisible();
    expect(await grid(page)).toBe("0".repeat(81));
    expect(await stored(page, "sudoku.corrupt.game")).toBe(text);
    await tapButton(page, "New Master game");
    await expect(page.locator(".screen")).toHaveCount(0);
    expect(await grid(page)).toBe(FIRST.givens);
    expect((await state(page)).phase).toBe("playing");
    expect(await stored(page, "sudoku.corrupt.game")).toBe(text);
  });
}
