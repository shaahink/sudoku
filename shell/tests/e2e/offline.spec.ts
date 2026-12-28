import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { workerInControl } from "./site";
import { tapCell, tapDigit } from "./touch";

const dist = fileURLToPath(new URL("../../dist/", import.meta.url));

/** The worker is not stored by itself, and the host's settings are not served. */
const NOT_STORED = ["sw.js", "vercel.json"];

test("with no network the app opens and plays, engine included", async ({ page, context }) => {
  await page.goto("/");
  await workerInControl(page);
  await context.setOffline(true);
  // The network really is gone: a file that is not stored cannot be fetched.
  expect(await page.evaluate(() => fetch("/vercel.json").then(() => "reached", () => "failed"))).toBe("failed");

  const engine = page.waitForResponse(/\.wasm$/);
  await page.reload();
  expect((await engine).fromServiceWorker()).toBe(true);
  await expect(page.locator(".cell.given")).toHaveCount(25);
  await tapCell(page, 0);
  await tapDigit(page, 9);
  await expect(page.locator(".cell").first().locator(".value")).toHaveText("9");
});

test("every built file is stored for offline use", async ({ page }) => {
  await page.goto("/");
  await workerInControl(page);
  const stored = await page.evaluate(async () => {
    const names = await caches.keys();
    const caught = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return caught.flat().map((request) => new URL(request.url).pathname.slice(1));
  });

  const built = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
  expect(stored.toSorted()).toEqual(built.filter((file) => !NOT_STORED.includes(file)).toSorted());

  for (const needed of [
    /^index\.html$/,
    /^assets\/.+\.js$/,
    /^assets\/.+\.css$/,
    /^assets\/.+\.wasm$/,
    /^manifest\.webmanifest$/,
    /^icon-192\.png$/,
    /^icon-512\.png$/,
    /^apple-touch-icon\.png$/,
  ]) {
    expect(stored.filter((file) => needed.test(file)), String(needed)).toHaveLength(1);
  }
});
