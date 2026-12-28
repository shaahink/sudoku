import { expect, test } from "@playwright/test";

/**
 * One layout check in WebKit, the engine Safari uses. It is the desktop
 * build, not iOS: it has no safe area and no Home Screen. It does prove the
 * container units and the grid behave in WebKit at the phone's size.
 */
test("the four bands stack inside the screen and the board is nine equal cells square", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".cell.given")).toHaveCount(25);
  const box = async (selector: string) => {
    const found = await page.locator(selector).boundingBox();
    if (found === null) {
      throw new Error(`${selector} is not on the page`);
    }
    return found;
  };
  const status = await box(".status");
  const board = await box(".board");
  const tools = await box(".tools");
  const digits = await box(".digits");
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };

  expect(board.width).toBeCloseTo(board.height, 0);
  expect(board.width).toBeCloseTo(viewport.width - 16, 0);
  expect(status.y + status.height).toBeLessThanOrEqual(board.y + 0.5);
  expect(board.y + board.height).toBeLessThanOrEqual(tools.y + 0.5);
  expect(tools.y + tools.height).toBeLessThanOrEqual(digits.y + 0.5);
  expect(digits.y + digits.height).toBeLessThanOrEqual(viewport.height);
  expect(tools.height).toBeGreaterThanOrEqual(44);
  expect(digits.height).toBeGreaterThanOrEqual(64);

  // The status band's two buttons are full touch targets, inside the band and beside the level.
  const level = await box(".level");
  const pause = await box(".pause");
  const menu = await box(".menu");
  for (const button of [pause, menu]) {
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.y + button.height).toBeLessThanOrEqual(status.y + status.height + 0.5);
  }
  expect(level.x + level.width).toBeLessThanOrEqual(pause.x);
  expect(pause.x + pause.width).toBeLessThanOrEqual(menu.x + 0.5);
  expect(menu.x + menu.width).toBeLessThanOrEqual(viewport.width);

  // Each key fills its band, so the whole band is the key's touch area and its label sits mid-band.
  expect((await box(".tool >> nth=0")).height).toBeCloseTo(tools.height, 0);
  expect((await box(".key >> nth=0")).height).toBeCloseTo(digits.height, 0);

  const first = await box(".cell >> nth=0");
  const last = await box(".cell >> nth=80");
  expect(first.width).toBeCloseTo(board.width / 9, 0);
  expect(last.x + last.width).toBeCloseTo(board.x + board.width, 0);
  expect(last.y + last.height).toBeCloseTo(board.y + board.height, 0);

  const digitSize = await page.locator(".cell.given").first().evaluate((cell) => parseFloat(getComputedStyle(cell).fontSize));
  expect(digitSize).toBeGreaterThanOrEqual(15);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
});
