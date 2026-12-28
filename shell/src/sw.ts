/// <reference lib="webworker" />

/**
 * The service worker: every built file is stored when a version installs, and
 * the app is served from that store, so it opens with no network
 * (design.md §8, Offline).
 *
 * Installing never takes over. A new version waits until the page says it is
 * a good moment, because only the page knows whether she is playing (D19).
 */

import { cleanupOutdatedCaches, precacheAndRoute, type PrecacheEntry } from "workbox-precaching";
import { TAKE_OVER } from "./update";

declare const self: ServiceWorkerGlobalScope & {
  /** The build replaces this with the list of files (vite.config.ts). */
  readonly BUILT_FILES: (PrecacheEntry | string)[];
};

self.addEventListener("message", (event) => {
  if (event.data === TAKE_OVER) {
    event.waitUntil(self.skipWaiting());
  }
});

// Without this the page of a first visit has no worker until its next launch,
// and a version that arrived meanwhile would not wait for anyone.
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

cleanupOutdatedCaches();
precacheAndRoute(self.BUILT_FILES, {
  // No file depends on its query string, so none may cause a miss offline.
  ignoreURLParametersMatching: [/.*/],
});
