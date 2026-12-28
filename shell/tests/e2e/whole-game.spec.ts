import { expect, test, type Page } from "@playwright/test";
import {
  answersExcept,
  at,
  button,
  cell,
  clockTicks,
  enter,
  grid,
  open,
  openCells,
  openMenu,
  puzzle,
  puzzles,
  records,
  right,
  savedGame,
  screen,
  state,
  stored,
  tapButton,
  timeIs,
  TOOL,
  wrong,
} from "./game";
import { tapCell, tapTool } from "./touch";

const FIRST = puzzle("master", 0);
const SECOND = puzzle("master", 1);
const OPEN = openCells(FIRST);
const LAST = at(OPEN, -1 + OPEN.length);

function tableRows(page: Page, id: string): Promise<string[]> {
  return screen(page, id)
    .locator("tr")
    .evaluateAll((rows) => rows.map((row) => [...row.children].map((one) => one.textContent).join(" | ")));
}

/** One right digit short of the end, with the clock at ten minutes. */
function nearlyDone(changes: Parameters<typeof savedGame>[0] = {}) {
  return savedGame({ answers: answersExcept(FIRST, [LAST]), elapsedMs: 600_000, ...changes });
}

test.describe("first run", () => {
  for (const [level, name] of [
    ["master", "Master"],
    ["extreme", "Extreme"],
  ] as const) {
    test(`the choice of level comes first, and ${name} starts the first puzzle of its file`, async ({ page }) => {
      await open(page);
      await expect(screen(page, "newGame")).toBeVisible();
      await expect(button(page, "New Master game")).toBeVisible();
      await expect(button(page, "New Extreme game")).toBeVisible();
      expect(await grid(page)).toBe("0".repeat(81));

      await tapButton(page, `New ${name} game`);
      await expect(page.locator(".screen")).toHaveCount(0);
      expect(await grid(page)).toBe(puzzle(level, 0).givens);
      await expect(page.locator(".level")).toHaveText(name);
      await expect(page.locator(".clock")).toHaveText("0:00");
      await expect(page.locator(".mistakes")).toHaveText("Mistakes 0/3");
      await timeIs(page, 65_000);
      await expect(page.locator(".clock")).toHaveText("1:05");
    });
  }

  test.describe("on a slow connection", () => {
    // The page's own request is delayed, not one the worker answers.
    test.use({ serviceWorkers: "block" });

    // Once a bug: each tap started its own load, and the second game replaced the first.
    test("a second tap while the puzzles load does not use up a puzzle", async ({ page }) => {
      const release = await holdMaster(page);
      await open(page);
      await tapButton(page, "New Master game");
      await tapButton(page, "New Master game");
      await release();
      await expect(page.locator(".screen")).toHaveCount(0);
      await clockTicks(page);
      expect((await records(page)).levels.master.played).toEqual([FIRST.id]);
      expect(await grid(page)).toBe(FIRST.givens);
    });

    // Once a bug: the game started its clock although a page had been opened since the choice.
    test("a game that arrives while the menu is open does not run its clock", async ({ page }) => {
      const release = await holdMaster(page);
      await open(page);
      await tapButton(page, "New Master game");
      await tapButton(page, "Menu");
      await release();
      await expect(page.locator(".app")).toHaveAttribute("data-phase", "playing");
      await expect(screen(page, "menu")).toBeVisible();
      await timeIs(page, 30_000);
      await clockTicks(page);
      await expect(page.locator(".clock")).toHaveText("0:00", { timeout: 1000 });
    });
  });
});

/** Holds the Master file back until the returned function is called. */
async function holdMaster(page: Page): Promise<() => Promise<void>> {
  const waiting: (() => void)[] = [];
  let released = false;
  await page.route("**/bank/master.txt", async (route) => {
    if (!released) {
      await new Promise<void>((resolve) => {
        waiting.push(resolve);
      });
    }
    await route.continue();
  });
  return async () => {
    await expect.poll(() => waiting.length).toBeGreaterThan(0);
    released = true;
    for (const answer of waiting) {
      answer();
    }
  };
}

test("a whole game by taps: solved, recorded, and the next one is a new puzzle", async ({ page }) => {
  await open(page);
  await tapButton(page, "New Master game");
  await expect(cell(page, 0)).toBeVisible();
  await expect(page.locator(".screen")).toHaveCount(0);

  // One slip on the way, so the count at the end has something to say.
  const slip = at(OPEN, 0);
  await enter(page, slip, wrong(FIRST.solution, slip));
  await expect(cell(page, slip)).toHaveClass(/wrong/);
  await timeIs(page, 754_000);
  for (const index of OPEN) {
    await expect(page.locator(".screen")).toHaveCount(0);
    await enter(page, index, right(FIRST.solution, index));
  }

  await expect(screen(page, "won")).toBeVisible();
  await expect(screen(page, "won").locator("h1")).toHaveText("Solved");
  expect(await tableRows(page, "won")).toEqual(["Time | 12:34", "Best Master time | 12:34", "Mistakes | 1/3"]);
  expect(await grid(page)).toBe(FIRST.solution);
  await timeIs(page, 900_000);
  await clockTicks(page);
  await expect(page.locator(".clock")).toHaveText("12:34");

  await tapButton(page, "Menu");
  await tapButton(page, "Records");
  await expect(screen(page, "records")).toBeVisible();
  expect(await tableRows(page, "records")).toEqual([
    "Level | Finished | Best time",
    "Master | 1 | 12:34",
    "Extreme | 0 | None yet",
  ]);
  await tapButton(page, "Menu");
  await tapButton(page, "Close");
  await expect(screen(page, "won")).toBeVisible();

  await tapButton(page, "New Master game");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).toBe(SECOND.givens);
  await expect(page.locator(".clock")).toHaveText("0:00");
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 0/3");
  expect((await records(page)).levels.master).toEqual({
    played: [FIRST.id, SECOND.id],
    finished: 1,
    bestMs: 754_000,
  });
});

for (const [words, before, after] of [
  ["slower", 300_000, 300_000],
  ["faster", 900_000, 600_000],
] as const) {
  test(`a game ${words} than the best time leaves the right best time`, async ({ page }) => {
    const extreme = { played: [], finished: 0, bestMs: null };
    await open(page, {
      game: nearlyDone(),
      records: { v: 1, levels: { master: { played: [FIRST.id], finished: 4, bestMs: before }, extreme } },
    });
    await enter(page, LAST, right(FIRST.solution, LAST));
    await expect(screen(page, "won")).toBeVisible();
    expect((await records(page)).levels.master).toEqual({ played: [FIRST.id], finished: 5, bestMs: after });
  });
}

test("three wrong digits end the game, and restart gives the same puzzle clean", async ({ page }) => {
  await open(page, { game: savedGame({ elapsedMs: 60_000 }) });
  const cells = [at(OPEN, 3), at(OPEN, 20), at(OPEN, 40)];
  for (const [index, mistake] of cells.entries()) {
    await expect(page.locator(".mistakes")).toHaveText(`Mistakes ${index}/3`);
    await expect(screen(page, "lost")).toHaveCount(0);
    await enter(page, mistake, wrong(FIRST.solution, mistake));
    await expect(cell(page, mistake)).toHaveClass(/wrong/);
    await expect(cell(page, mistake).locator(".value")).toHaveText(String(wrong(FIRST.solution, mistake)));
  }
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 3/3");
  await expect(screen(page, "lost")).toBeVisible();

  // The board is still there to read, and nothing covers it.
  await expect(page.locator(".cell.given")).toHaveCount(81 - OPEN.length);
  await expect(page.locator(".cell.wrong")).toHaveCount(3);
  const board = await page.locator(".board").boundingBox();
  const below = await screen(page, "lost").boundingBox();
  expect(below?.y).toBeGreaterThanOrEqual((board?.y ?? 0) + (board?.height ?? 0) - 0.5);

  // Nothing more can be entered: the keys are gone and the board takes no selection.
  const lostGame = await state(page);
  expect(lostGame.phase).toBe("lost");
  await expect(page.locator(".digits")).toBeHidden();
  await expect(page.locator(".tools")).toBeHidden();
  await tapCell(page, at(OPEN, 10));
  await expect(cell(page, at(cells, 2))).toHaveClass(/selected/);
  expect(await state(page)).toEqual(lostGame);
  expect((await records(page)).levels.master.finished).toBe(0);

  // Restart is where the digit keys were, so a second tap of the losing digit must not clear the board.
  await tapButton(page, "Restart");
  await expect(screen(page, "confirmRestart")).toBeVisible();
  expect(await state(page)).toEqual(lostGame);
  await tapButton(page, "Cancel");
  await expect(screen(page, "lost")).toBeVisible();

  await tapButton(page, "Restart");
  await tapButton(page, "Restart");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).toBe(FIRST.givens);
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 0/3");
  await expect(page.locator(".clock")).toHaveText("0:00");
  await expect(page.locator(".cell.selected")).toHaveCount(0);
  const restarted = await state(page);
  expect(restarted).toEqual(savedGame({ lastMs: restarted.lastMs }));
});

test("with mistakes off a wrong digit gives no signal, nor does a full wrong grid", async ({ page }) => {
  const left = [LAST, at(OPEN, 0), at(OPEN, 1), at(OPEN, 2), at(OPEN, 3)];
  await open(page, { game: savedGame({ mistakesOn: false, answers: answersExcept(FIRST, left) }) });
  const looks = (index: number) =>
    cell(page, index).evaluate((one) => {
      const { color, backgroundColor, boxShadow, fontWeight, textDecorationLine, opacity } = getComputedStyle(one);
      return [one.className, color, backgroundColor, boxShadow, fontWeight, textDecorationLine, opacity];
    });

  // Four wrong digits, one more than would end a game with mistakes on.
  await enter(page, LAST, right(FIRST.solution, LAST));
  for (const index of left.slice(1)) {
    const correct = await looks(LAST);
    await enter(page, index, wrong(FIRST.solution, index));
    // The same as the right answer looked while it was the selected cell.
    if (index === left[1]) {
      expect(await looks(index)).toEqual(correct);
    }
  }
  await expect(page.locator(".cell.wrong")).toHaveCount(0);
  await expect(page.locator(".mistakes")).toHaveText("");

  // Full and wrong: still playing, nothing on screen, the clock still running.
  expect(await grid(page)).not.toContain("0");
  await expect(page.locator(".screen")).toHaveCount(0);
  await expect(page.locator(".app")).toHaveAttribute("data-phase", "playing");
  await timeIs(page, 30_000);
  await expect(page.locator(".clock")).toHaveText("0:30");
  await tapCell(page, 40);
  expect(new Set((await Promise.all(left.slice(1).map(looks))).map(String)).size).toBe(1);

  for (const index of left.slice(1)) {
    await expect(page.locator(".screen")).toHaveCount(0);
    await enter(page, index, right(FIRST.solution, index));
  }
  await expect(screen(page, "won")).toBeVisible();
  expect(await tableRows(page, "won")).toEqual(["Time | 0:30", "Best Master time | 0:30"]);
});

test("when every puzzle of a level is started, choosing it says so and starts nothing", async ({ page }) => {
  const played = puzzles("master").map(({ id }) => id);
  const empty = { played: [], finished: 0, bestMs: null };
  await open(page, {
    records: { v: 1, levels: { master: { played, finished: 0, bestMs: null }, extreme: empty } },
  });
  await tapButton(page, "New Master game");
  await expect(screen(page, "noPuzzlesLeft")).toContainText("No Master puzzles left");
  expect((await state(page)).phase).toBe("none");
  expect((await records(page)).levels.master.played).toEqual(played);

  await tapButton(page, "New Extreme game");
  await expect(page.locator(".screen")).toHaveCount(0);
  expect(await grid(page)).toBe(puzzle("extreme", 0).givens);
});

test("running out while a game is in play leaves that game as it was", async ({ page }) => {
  const played = puzzles("extreme").map(({ id }) => id);
  const master = { played: [FIRST.id], finished: 0, bestMs: null };
  await open(page, {
    game: savedGame({ answers: answersExcept(FIRST, OPEN.slice(5)), elapsedMs: 42_000 }),
    records: { v: 1, levels: { master, extreme: { played, finished: 0, bestMs: null } } },
  });
  const before = await grid(page);
  await openMenu(page);
  await tapButton(page, "New game");
  await tapButton(page, "New Extreme game");
  await expect(screen(page, "noPuzzlesLeft")).toContainText("No Extreme puzzles left");
  await timeIs(page, 60_000);
  await tapButton(page, "Menu");
  await tapButton(page, "Close");
  expect(await grid(page)).toBe(before);
  await expect(page.locator(".clock")).toHaveText("0:42");
});

test.describe("a bank file that cannot be loaded", () => {
  test.use({ serviceWorkers: "block" });

  test("is a different message from a level that has run out, and her game is kept", async ({ page }) => {
    await page.route("**/bank/extreme.txt", (route) => route.abort());
    await open(page, { game: savedGame({ elapsedMs: 42_000 }) });
    await openMenu(page);
    await tapButton(page, "New game");
    await tapButton(page, "New Extreme game");
    const before = await grid(page);
    await expect(screen(page, "noPuzzlesLeft")).toContainText("The Extreme puzzles could not be loaded");
    expect((JSON.parse((await stored(page, "sudoku.game")) ?? "") as { puzzleId: string }).puzzleId).toBe(FIRST.id);
    // The page is over her game, with its clock stopped, and Cancel gives the game back as it was.
    await timeIs(page, 60_000);
    await tapButton(page, "Cancel");
    await expect(page.locator(".screen")).toHaveCount(0);
    expect(await grid(page)).toBe(before);
    await expect(page.locator(".clock")).toHaveText("0:42");
    await tapTool(page, TOOL.notes);
    await expect(page.locator(".app")).toHaveAttribute("data-notes-mode", "true");
  });
});
