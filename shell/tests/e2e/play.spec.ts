import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./seeded";
import { digitCentre, Finger, tapCell, tapDigit, tapTool } from "./touch";

function cell(page: Page, index: number): Locator {
  return page.locator(".cell").nth(index);
}

async function open(page: Page): Promise<void> {
  await page.goto("/");
  // The fixture puzzle has 25 givens: the engine is up and a game is on screen.
  await expect(page.locator(".cell.given")).toHaveCount(25);
}

test("a tap selects a cell and marks its row, column and box", async ({ page }) => {
  await open(page);
  await tapCell(page, 40);
  await expect(cell(page, 40)).toHaveClass(/selected/);
  await expect(page.locator(".cell.peer")).toHaveCount(20);
});

test("a digit goes into the selected cell as an answer", async ({ page }) => {
  await open(page);
  await tapCell(page, 0);
  await tapDigit(page, 9);
  await expect(cell(page, 0).locator(".value")).toHaveText("9");
  await expect(cell(page, 0)).toHaveClass(/answer/);
});

test("a given does not change", async ({ page }) => {
  await open(page);
  await tapCell(page, 4);
  await tapDigit(page, 1);
  await expect(cell(page, 4).locator(".value")).toHaveText("5");
  await expect(cell(page, 4)).toHaveClass(/given/);
});

test("in notes mode a digit is pencilled into its fixed slot", async ({ page }) => {
  await open(page);
  await tapCell(page, 0);
  await tapTool(page, 2);
  await expect(page.locator(".app")).toHaveAttribute("data-notes-mode", "true");
  await tapDigit(page, 7);
  await expect(cell(page, 0).locator(".notes span").nth(6)).toHaveText("7");
  await expect(cell(page, 0).locator(".value")).toHaveText("");
});

test("the game is still there after a reload", async ({ page }) => {
  await open(page);
  await tapCell(page, 0);
  await tapDigit(page, 9);
  await expect(cell(page, 0).locator(".value")).toHaveText("9");
  await page.reload();
  await expect(cell(page, 0).locator(".value")).toHaveText("9");
  await expect(cell(page, 0)).toHaveClass(/selected/);
});

test("at lift, a press shows at finger-down and the digit lands when the finger lifts", async ({ page }) => {
  await open(page);
  await tapCell(page, 0);
  const finger = await Finger.on(page);
  await finger.down(await digitCentre(page, 3));
  await expect(page.locator(".key").nth(2)).toHaveClass(/pressed/);
  await expect(cell(page, 0).locator(".value")).toHaveText("");
  await finger.up();
  await expect(cell(page, 0).locator(".value")).toHaveText("3");
  await expect(page.locator(".key.pressed")).toHaveCount(0);
});

test("at lift, sliding off the key cancels it", async ({ page }) => {
  await open(page);
  await tapCell(page, 0);
  const finger = await Finger.on(page);
  await finger.down(await digitCentre(page, 3));
  await finger.move(await digitCentre(page, 4));
  await expect(page.locator(".key.pressed")).toHaveCount(0);
  await finger.up();
  await expect(cell(page, 0).locator(".value")).toHaveText("");
});

test("at lift, sliding off and back onto the key still enters it", async ({ page }) => {
  await open(page);
  await tapCell(page, 0);
  const finger = await Finger.on(page);
  await finger.down(await digitCentre(page, 3));
  await finger.move(await digitCentre(page, 4));
  await finger.move(await digitCentre(page, 3));
  await expect(page.locator(".key").nth(2)).toHaveClass(/pressed/);
  await finger.up();
  await expect(cell(page, 0).locator(".value")).toHaveText("3");
});

test("set to finger-down, the digit lands before the finger lifts, and once", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("sudoku.debug", JSON.stringify({ commitOn: "down", guard: true }));
  });
  await open(page);
  await tapCell(page, 0);
  const finger = await Finger.on(page);
  await finger.down(await digitCentre(page, 3));
  await expect(cell(page, 0).locator(".value")).toHaveText("3");
  await finger.up();
  await expect(cell(page, 0).locator(".value")).toHaveText("3");
});

test("the page does not scroll, and the surfaces take no browser gestures", async ({ page }) => {
  await open(page);
  const finger = await Finger.on(page);
  await finger.down({ x: 200, y: 700 });
  await finger.move({ x: 200, y: 200 });
  await finger.up();
  expect(await page.evaluate(() => [scrollX, scrollY, document.body.scrollTop])).toEqual([0, 0, 0]);
  for (const surface of [".board", ".tools", ".digits"]) {
    await expect(page.locator(surface)).toHaveCSS("touch-action", "none");
  }
});

test("five taps on the level name open the panel, which shows a touch-to-paint time", async ({ page }) => {
  await open(page);
  await tapCell(page, 0);
  const level = await page.locator(".level").boundingBox();
  for (let tap = 0; tap < 5; tap += 1) {
    await page.touchscreen.tap((level?.x ?? 0) + 20, (level?.y ?? 0) + 20);
  }
  await expect(page.locator(".panel")).toBeVisible();
  await expect(page.locator(".panel pre")).toContainText(/touch→paint\s+last \d/);
  await expect(page.locator(".panel pre")).toContainText(/version\s+\S+/);
});
