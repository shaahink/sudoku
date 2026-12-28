import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./seeded";
import { buildVersion, leaveAndReturn, serve, workerInControl, type Site } from "./site";
import { tapCell, tapDigit } from "./touch";

/** Two builds that differ only in their version, served from their own port. */
let folder: string;
let site: Site;

// Two release builds run first, on a machine that may be busy with others.
test.describe.configure({ timeout: 60_000 });

test.beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "sudoku-update-"));
  // One after the other: Vite refuses two builds of one project at a time.
  await buildVersion("v1", join(folder, "v1"));
  await buildVersion("v2", join(folder, "v2"));
  site = await serve(join(folder, "v1"));
});

test.afterAll(async () => {
  site?.close();
  await rm(folder, { recursive: true, force: true });
});

function panelText(page: Page): Promise<string | null> {
  return page.locator(".panel pre").textContent();
}

async function openPanel(page: Page): Promise<void> {
  const level = await page.locator(".level").boundingBox();
  for (let tap = 0; tap < 5; tap += 1) {
    await page.touchscreen.tap((level?.x ?? 0) + 20, (level?.y ?? 0) + 20);
  }
  await expect(page.locator(".panel")).toBeVisible();
}

function workerState(page: Page): Promise<{ waiting: string | undefined; installing: boolean }> {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return { waiting: registration?.waiting?.state, installing: registration?.installing !== null };
  });
}

test("a new version waits while she plays, and is applied once when she returns", async ({ page }) => {
  let loads = 0;
  page.on("domcontentloaded", () => {
    loads += 1;
  });
  await page.goto(site.origin);
  await workerInControl(page);
  await tapCell(page, 0);
  await tapDigit(page, 9);
  const entered = page.locator(".cell").first().locator(".value");
  await expect(entered).toHaveText("9");

  // The app's own check finds the new version: she returns after the five minutes.
  site.publish(join(folder, "v2"));
  await page.clock.setFixedTime(Date.now() + 6 * 60 * 1000);
  await leaveAndReturn(page);
  await expect.poll(() => workerState(page)).toEqual({ waiting: "installed", installing: false });

  // She is looking at the app, so nothing changes under her.
  await tapCell(page, 1);
  await openPanel(page);
  await page.waitForTimeout(500);
  expect(await panelText(page)).toMatch(/version\s+v1\n/);
  expect((await workerState(page)).waiting).toBe("installed");
  expect(loads).toBe(1);

  const reloaded = page.waitForEvent("domcontentloaded");
  await leaveAndReturn(page);
  await reloaded;
  await expect(page.locator(".cell.given")).toHaveCount(25);
  await expect(entered).toHaveText("9");
  await openPanel(page);
  expect(await panelText(page)).toMatch(/version\s+v2\n/);
  await workerInControl(page);
  expect(await workerState(page)).toEqual({ waiting: undefined, installing: false });

  // Once, not in a loop: returning again finds nothing left to apply.
  await leaveAndReturn(page);
  await page.waitForTimeout(500);
  expect(loads).toBe(2);
});
