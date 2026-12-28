import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { tapCell, tapDigit } from "./touch";

/**
 * The launch and per-call budgets (design.md §7). The numbers live in
 * tools/budgets.json: a budget is set from a measurement and then only
 * tightened. `null` means it has not been set yet, and the test only reports.
 */
interface Budgets {
  readonly applyMs: number | null;
  readonly launchMs: number | null;
}

const budgets = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../../tools/budgets.json", import.meta.url)), "utf8"),
) as Budgets;

test("launch to a usable board is inside its budget", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cell.given")).toHaveCount(25);
  const launchMs = await page.evaluate(() => performance.now());
  test.info().annotations.push({ type: "launchMs", description: launchMs.toFixed(0) });
  if (budgets.launchMs !== null) {
    expect(launchMs).toBeLessThanOrEqual(budgets.launchMs);
  }
});

test("one apply call is inside its budget", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cell.given")).toHaveCount(25);
  await tapCell(page, 0);
  await tapDigit(page, 9);
  const level = await page.locator(".level").boundingBox();
  for (let tap = 0; tap < 5; tap += 1) {
    await page.touchscreen.tap((level?.x ?? 0) + 20, (level?.y ?? 0) + 20);
  }
  const text = (await page.locator(".panel pre").textContent()) ?? "";
  const applyMs = Number(/apply\s+([\d.]+) ms/.exec(text)?.[1]);
  test.info().annotations.push({ type: "applyMs", description: String(applyMs) });
  expect(Number.isFinite(applyMs)).toBe(true);
  if (budgets.applyMs !== null) {
    expect(applyMs).toBeLessThanOrEqual(budgets.applyMs);
  }
});
