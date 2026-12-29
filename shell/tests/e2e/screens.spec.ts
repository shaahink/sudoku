import { expect, test, type Locator, type Page } from "@playwright/test";
import type { State } from "../../src/generated/State";
import {
  answersExcept,
  at,
  beforeHint,
  button,
  enter,
  open,
  openCells,
  openMenu,
  pause,
  puzzle,
  puzzles,
  right,
  savedGame,
  screen,
  state,
  tapButton,
  TOOL,
  wrong,
  type Seed,
} from "./game";
import { Finger, tapCell, tapDigit, tapTool, type Point } from "./touch";

const FIRST = puzzle("master", 0);
const OPEN = openCells(FIRST);
const LAST = at(OPEN, 0);

const nearlyDone = savedGame({ answers: answersExcept(FIRST, [LAST]) });
const nobody = { played: [], finished: 0, bestMs: null };
const allPlayed = { played: puzzles("master").map(({ id }) => id), finished: 500, bestMs: 45_296_000 };

async function menuPage(page: Page, name: string): Promise<void> {
  await openMenu(page);
  await tapButton(page, name);
}

interface Visit {
  readonly shows: string;
  readonly seed: Seed;
  reach(page: Page): Promise<void>;
}

/** Every screen, by the way she gets to it. */
const VISITS: readonly Visit[] = [
  { shows: "first run", seed: {}, reach: () => Promise.resolve() },
  {
    shows: "notes in play",
    seed: { game: savedGame() },
    reach: async (page) => {
      await tapTool(page, TOOL.notes);
      await tapCell(page, LAST);
      await tapDigit(page, 5);
    },
  },
  { shows: "menu", seed: { game: savedGame() }, reach: openMenu },
  { shows: "menu", seed: { game: savedGame(), settings: { mistakesOn: false } }, reach: openMenu },
  { shows: "newGame", seed: { game: savedGame() }, reach: (page) => menuPage(page, "New game") },
  { shows: "confirmRestart", seed: { game: savedGame() }, reach: (page) => menuPage(page, "Restart") },
  { shows: "records", seed: { game: savedGame() }, reach: (page) => menuPage(page, "Records") },
  { shows: "paused", seed: { game: savedGame() }, reach: pause },
  {
    shows: "won",
    seed: { game: nearlyDone },
    reach: (page) => enter(page, LAST, right(FIRST.solution, LAST)),
  },
  {
    shows: "lost",
    seed: { game: savedGame({ mistakes: 2 }) },
    reach: (page) => enter(page, LAST, wrong(FIRST.solution, LAST)),
  },
  {
    shows: "noPuzzlesLeft",
    seed: { records: { v: 1, levels: { master: allPlayed, extreme: nobody } } },
    reach: (page) => tapButton(page, "New Master game"),
  },
  { shows: "needsUpdate", seed: { game: '{"v":2}' }, reach: () => Promise.resolve() },
  {
    shows: "hint",
    seed: { game: beforeHint("nineSteps") },
    reach: (page) => tapTool(page, TOOL.hint),
  },
];

function longestMotionMs(page: Page): Promise<number> {
  return page.evaluate(() => {
    const lengths = [...document.querySelectorAll("*")].flatMap((one) =>
      [undefined, "::before", "::after"].flatMap((pseudo) => {
        const style = getComputedStyle(one, pseudo);
        const moves = style.animationName === "none" ? style.transitionDuration : `${style.transitionDuration},${style.animationDuration}`;
        return moves.split(",").map((time) => parseFloat(time) * (time.trim().endsWith("ms") ? 1 : 1000));
      }),
    );
    // Script can start one too, and that shows here and not in the styles.
    const running = document.getAnimations().map((one) => Number(one.effect?.getComputedTiming().endTime ?? 0));
    return Math.max(0, ...lengths, ...running);
  });
}

/** Buttons too small for a finger, or partly off the screen, by name and size. */
function badButtons(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll("button, .tool")].flatMap((one) => {
      const { width, height, left, top, right: end, bottom } = one.getBoundingClientRect();
      const seen = getComputedStyle(one).visibility === "visible" && width > 0;
      const fits = left >= 0 && top >= 0 && end <= innerWidth + 0.5 && bottom <= innerHeight + 0.5;
      return !seen || (width >= 44 && height >= 44 && fits) ? [] : [`${one.textContent} ${width} by ${height} at ${top}`];
    }),
  );
}

async function expectNoScroll(page: Page): Promise<void> {
  const finger = await Finger.on(page);
  await finger.down({ x: 200, y: 640 });
  for (const y of [500, 350, 200]) {
    await finger.move({ x: 200, y });
  }
  await finger.up();
  const found = await page.evaluate(() => ({
    moved: [scrollX, scrollY, document.body.scrollTop],
    fits: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth,
    scrolled: [...document.querySelectorAll("*")].filter((one) => one.scrollTop !== 0).length,
  }));
  expect(found).toEqual({ moved: [0, 0, 0], fits: true, scrolled: 0 });
}

for (const { shows, seed, reach } of VISITS) {
  const how = seed.settings === undefined ? "" : " with mistakes off";
  test(`${shows}${how}: nothing moves for long, the page does not scroll, every button is a full target`, async ({ page }) => {
    await open(page, seed);
    await reach(page);
    if (shows !== "first run" && shows !== "notes in play") {
      await expect(screen(page, shows)).toBeVisible();
    }
    expect(await longestMotionMs(page)).toBeLessThanOrEqual(150);
    expect(await badButtons(page)).toEqual([]);
    await expectNoScroll(page);
  });
}

/** The space iOS keeps on a Home Screen app at this size: the status bar and the home indicator. */
async function withSafeAreas(page: Page): Promise<void> {
  await page.addStyleTag({ content: ":root { --safe-top: 62px !important; --safe-bottom: 34px !important; }" });
  expect((await page.locator(".status").boundingBox())?.y).toBe(62);
}

function edges(target: Locator): Promise<{ top: number; bottom: number }> {
  return target.evaluate((one) => {
    const { top, bottom } = one.getBoundingClientRect();
    return { top, bottom };
  });
}

test("a long hint fits under the digit keys at every step, clear of the home indicator", async ({ page }) => {
  await open(page, { game: beforeHint("nineSteps") });
  await withSafeAreas(page);
  await tapTool(page, TOOL.hint);
  const hint = screen(page, "hint");
  for (let step = 1; step <= 9; step += 1) {
    await expect(hint.locator("h1")).toHaveText(`Step ${step} of 9`);
    const { top, bottom } = await edges(hint);
    expect(top, `step ${step}`).toBeGreaterThanOrEqual((await edges(page.locator(".digits"))).bottom - 0.5);
    expect(bottom, `step ${step}`).toBeLessThanOrEqual(874 - 34 + 0.5);
    expect(await badButtons(page)).toEqual([]);
    if (step < 9) {
      await tapButton(page, "Next");
    }
  }
});

async function centre(page: Page, name: string): Promise<Point> {
  const box = await button(page, name).boundingBox();
  return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
}

test("a press on a menu button that slides off before lifting does nothing", async ({ page }) => {
  await open(page, { game: savedGame() });
  await openMenu(page);
  const before: State = await state(page);
  const finger = await Finger.on(page);
  for (const name of ["New game", "Restart", "Records", "Dark", "Close"]) {
    const from = await centre(page, name);
    await finger.down(from);
    await expect(button(page, name)).toHaveClass(/pressed/);
    await finger.move({ x: from.x, y: from.y + 60 });
    await expect(button(page, name)).not.toHaveClass(/pressed/);
    await finger.up();
    await expect(screen(page, "menu")).toBeVisible();
  }
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/);
  expect(await state(page)).toEqual(before);

  // Slid off and back on, it still counts.
  const from = await centre(page, "Restart");
  await finger.down(from);
  await finger.move({ x: from.x, y: from.y + 60 });
  await finger.move(from);
  await finger.up();
  await expect(screen(page, "confirmRestart")).toBeVisible();
});

test("sliding off the pause and menu buttons in the status band does nothing", async ({ page }) => {
  await open(page, { game: savedGame() });
  const finger = await Finger.on(page);
  for (const name of [".pause", ".menu"]) {
    const box = await page.locator(`.status ${name}`).boundingBox();
    const from = { x: (box?.x ?? 0) + 22, y: (box?.y ?? 0) + 22 };
    await finger.down(from);
    await expect(page.locator(`.status ${name}`)).toHaveClass(/pressed/);
    await finger.move({ x: from.x, y: from.y + 80 });
    await finger.up();
    await expect(page.locator(".screen")).toHaveCount(0);
  }
  expect((await state(page)).phase).toBe("playing");
});

test.describe("when a level's puzzles cannot be loaded", () => {
  test.use({ serviceWorkers: "block" });

  test("the buttons of the page that says so are full targets", async ({ page }) => {
    await page.route("**/bank/master.txt", (route) => route.abort());
    await open(page);
    await tapButton(page, "New Master game");
    await expect(page.locator(".screen")).toContainText("could not be loaded");
    expect(await badButtons(page)).toEqual([]);
  });
});
