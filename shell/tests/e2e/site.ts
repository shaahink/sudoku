/**
 * A plain static host for the tests that need to publish a new version, and
 * the two things a test does to a page to stand in for the phone: finish the
 * install, and leave and return.
 */

import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { Page } from "@playwright/test";

const shell = fileURLToPath(new URL("../../", import.meta.url));

const TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
};

/** A release build stamped `version`, written to `outDir` and not to `dist`. */
export async function buildVersion(version: string, outDir: string): Promise<void> {
  const vite = join(shell, "node_modules/vite/bin/vite.js");
  await promisify(execFile)(process.execPath, [vite, "build", "--outDir", outDir, "--emptyOutDir"], {
    cwd: shell,
    // The test runner sets NODE_ENV to "test", which would make this a development build.
    env: { ...process.env, APP_VERSION: version, NODE_ENV: "production" },
  });
}

export interface Site {
  readonly origin: string;
  /** What the next request is answered from: a deploy, in one line. */
  publish(folder: string): void;
  close(): void;
}

/**
 * Every file is sent as cacheable for an hour, the worst a host could do, so
 * an update that trusted the browser's cache would get the old files.
 */
export async function serve(folder: string): Promise<Site> {
  let root = folder;
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const file = normalize(pathname.endsWith("/") ? `${pathname}index.html` : pathname);
    readFile(join(root, file)).then(
      (body) => {
        const type = TYPES[extname(file)] ?? "text/plain";
        response.writeHead(200, { "Content-Type": type, "Cache-Control": "max-age=3600" }).end(body);
      },
      () => {
        response.writeHead(404).end();
      },
    );
  });
  // Any free port, so no other checkout's run can collide with it.
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    publish: (next) => {
      root = next;
    },
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

/** An active worker has stored every file: it cannot finish installing otherwise. */
export async function workerInControl(page: Page): Promise<void> {
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
}

/** The browser under test never hides a page, so the page is told that it did. */
export async function leaveAndReturn(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const hidden of [true, false]) {
      Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: hidden ? "hidden" : "visible",
      });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }
  });
}
