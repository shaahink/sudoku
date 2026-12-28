/**
 * Fingers for the browser tests. Taps go through the browser's real touch
 * pipeline, so the page receives the pointer and touch events a phone sends.
 */

import type { CDPSession, Page } from "@playwright/test";

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The middle of tile `index` on a surface laid out as `columns` by `rows`. */
export async function tileCentre(
  page: Page,
  surface: string,
  index: number,
  grid: { columns: number; rows: number },
): Promise<Point> {
  const box = await page.locator(surface).boundingBox();
  if (box === null) {
    throw new Error(`${surface} is not on the page`);
  }
  const column = index % grid.columns;
  const row = Math.floor(index / grid.columns);
  return {
    x: box.x + ((column + 0.5) * box.width) / grid.columns,
    y: box.y + ((row + 0.5) * box.height) / grid.rows,
  };
}

export async function tapCell(page: Page, index: number): Promise<void> {
  const point = await tileCentre(page, ".board", index, { columns: 9, rows: 9 });
  await page.touchscreen.tap(point.x, point.y);
}

/** Digit keys are numbered from 1, as she sees them. */
export async function tapDigit(page: Page, digit: number): Promise<void> {
  const point = await digitCentre(page, digit);
  await page.touchscreen.tap(point.x, point.y);
}

export function digitCentre(page: Page, digit: number): Promise<Point> {
  return tileCentre(page, ".digits", digit - 1, { columns: 9, rows: 1 });
}

/** 0 Undo, 1 Erase, 2 Notes, 3 Hint. */
export async function tapTool(page: Page, index: number): Promise<void> {
  const point = await tileCentre(page, ".tools", index, { columns: 4, rows: 1 });
  await page.touchscreen.tap(point.x, point.y);
}

/** One finger, moved by hand: for presses that slide or are held. Chromium only. */
export class Finger {
  private constructor(private readonly session: CDPSession) {}

  static async on(page: Page): Promise<Finger> {
    return new Finger(await page.context().newCDPSession(page));
  }

  down(point: Point): Promise<unknown> {
    return this.send("touchStart", [point]);
  }

  move(point: Point): Promise<unknown> {
    return this.send("touchMove", [point]);
  }

  up(): Promise<unknown> {
    return this.send("touchEnd", []);
  }

  private send(type: "touchStart" | "touchMove" | "touchEnd", points: readonly Point[]): Promise<unknown> {
    const touchPoints = points.map((point) => ({ x: point.x, y: point.y, id: 1 }));
    return this.session.send("Input.dispatchTouchEvent", { type, touchPoints });
  }
}
