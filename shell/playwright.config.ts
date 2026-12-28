import { defineConfig } from "@playwright/test";

/**
 * Chromium with touch on, at the target phone's size, carries the behaviour
 * tests. WebKit gets one layout check. Neither is iOS Safari: these catch
 * regressions, and the phone is the judge of feel (design.md §7, ladder 7-8).
 */
/** Each checkout can serve its own build: set E2E_PORT when two run at once. */
const port = Number(process.env["E2E_PORT"] ?? 4173);
const origin = `http://127.0.0.1:${port}`;

const phone = { viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: true,
  reporter: [["list"]],
  use: { baseURL: origin },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port}`,
    url: origin,
    reuseExistingServer: false,
  },
  projects: [
    { name: "chromium-phone", use: { browserName: "chromium", ...phone }, testIgnore: /layout\.spec\.ts/ },
    {
      name: "webkit-layout",
      use: { browserName: "webkit", viewport: phone.viewport, deviceScaleFactor: 3, hasTouch: true },
      testMatch: /layout\.spec\.ts/,
    },
  ],
});
