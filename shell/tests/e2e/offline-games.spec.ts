import { expect, test } from "@playwright/test";
import {
  at,
  cell,
  enter,
  grid,
  open,
  openCells,
  openMenu,
  puzzle,
  ready,
  right,
  screen,
  tapButton,
  toLastStep,
  TOOL,
} from "./game";
import { workerInControl } from "./site";
import { tapTool } from "./touch";

test("after one visit, a new game at each level starts and plays with no network", async ({ page, context }) => {
  await open(page);
  await workerInControl(page);
  await context.setOffline(true);
  // The network really is gone: a file that is not stored cannot be fetched.
  expect(await page.evaluate(() => fetch("/vercel.json").then(() => "reached", () => "failed"))).toBe("failed");
  await page.reload();
  await ready(page);
  await expect(screen(page, "newGame")).toBeVisible();

  for (const [level, name] of [
    ["master", "Master"],
    ["extreme", "Extreme"],
  ] as const) {
    if (level === "extreme") {
      await openMenu(page);
      await tapButton(page, "New game");
    }
    const file = page.waitForResponse(`**/bank/${level}.txt`);
    await tapButton(page, `New ${name} game`);
    expect((await file).fromServiceWorker()).toBe(true);
    const dealt = puzzle(level, 0);
    await expect(page.locator(".screen")).toHaveCount(0);
    expect(await grid(page)).toBe(dealt.givens);
    const first = at(openCells(dealt), 0);
    await enter(page, first, right(dealt.solution, first));
    await expect(cell(page, first)).toHaveClass(/answer/);
    await tapTool(page, TOOL.hint);
    await toLastStep(page);
    await expect(screen(page, "hint").locator(".screen-text")).toContainText(/So \d goes in row \d, column \d\./);
  }
});
