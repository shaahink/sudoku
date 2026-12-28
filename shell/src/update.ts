/**
 * When a new version is looked for and when it is applied (D19, design.md §8).
 *
 * iOS resumes a Home Screen app far more often than it launches one, so both
 * happen at start-up and each time the app becomes visible. A new version
 * installs and waits; it is applied only then, before she touches anything.
 *
 * `next` holds every decision and is pure. The rest of the file carries them out.
 */

/** The message that tells a waiting worker to take over. `sw.ts` listens for it. */
export const TAKE_OVER = "take-over";

export const CHECK_EVERY_MS = 5 * 60 * 1000;

export interface UpdateState {
  /** A worker controls this page. */
  readonly controlled: boolean;
  readonly visible: boolean;
  /** She has touched the app since it last became visible. */
  readonly touched: boolean;
  /** A newer worker took over, so this page is the old version. */
  readonly outdated: boolean;
  readonly reloaded: boolean;
  readonly lastCheckAt: number | null;
}

export type UpdateEvent =
  | { readonly type: "started" | "shown"; readonly waiting: boolean; readonly nowMs: number }
  | { readonly type: "hidden" | "touched" | "controllerChanged" };

/** `apply` tells the waiting version to take over. The reload follows once it has. */
export type Effect = "none" | "check" | "apply" | "reload";

export interface Decision {
  readonly state: UpdateState;
  readonly effect: Effect;
}

export function initialState(controlled: boolean, visible: boolean): UpdateState {
  return {
    controlled,
    visible,
    touched: false,
    outdated: false,
    reloaded: false,
    lastCheckAt: null,
  };
}

export function next(state: UpdateState, event: UpdateEvent): Decision {
  switch (event.type) {
    case "started":
      return applyOrCheck(state, event.waiting, event.nowMs);
    case "shown":
      return applyOrCheck({ ...state, visible: true, touched: false }, event.waiting, event.nowMs);
    case "hidden":
      return { state: { ...state, visible: false }, effect: "none" };
    case "touched":
      return { state: { ...state, touched: true }, effect: "none" };
    case "controllerChanged":
      // The first worker a page ever gets is the version it already shows.
      return reloadIfAllowed({ ...state, controlled: true, outdated: state.controlled });
  }
}

function applyOrCheck(state: UpdateState, waiting: boolean, nowMs: number): Decision {
  if (state.outdated) {
    return reloadIfAllowed(state);
  }
  if (waiting && !state.touched) {
    return { state, effect: "apply" };
  }
  if (state.lastCheckAt !== null && nowMs - state.lastCheckAt < CHECK_EVERY_MS) {
    return { state, effect: "none" };
  }
  return { state: { ...state, lastCheckAt: nowMs }, effect: "check" };
}

/** Once per page life, and never under her finger: then it waits for her next return. */
function reloadIfAllowed(state: UpdateState): Decision {
  if (!state.outdated || state.reloaded || !state.visible || state.touched) {
    return { state, effect: "none" };
  }
  return { state: { ...state, reloaded: true }, effect: "reload" };
}

/** What the debug panel can show. */
export interface UpdateStatus {
  readonly controlled: boolean;
  readonly waiting: boolean;
  readonly lastCheckAt: number | null;
  readonly lastError: string | null;
}

let state = initialState(false, true);
let registration: ServiceWorkerRegistration | undefined;
let lastError: string | null = null;

export function updateStatus(): UpdateStatus {
  return {
    controlled: state.controlled,
    waiting: isWaiting(),
    lastCheckAt: state.lastCheckAt,
    lastError,
  };
}

/** Built app only: in development a worker would go on serving old code. */
export function startUpdates(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }
  const workers = navigator.serviceWorker;
  state = initialState(workers.controller !== null, !document.hidden);
  workers.addEventListener("controllerchange", () => {
    handle({ type: "controllerChanged" });
  });
  addEventListener("pointerdown", () => handle({ type: "touched" }), { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    handle(document.hidden ? { type: "hidden" } : appeared("shown"));
  });
  void findRegistration();
}

async function findRegistration(): Promise<void> {
  try {
    adopt(await navigator.serviceWorker.getRegistration());
  } catch (error) {
    lastError = String(error);
  }
  handle(appeared("started"));
}

function appeared(type: "started" | "shown"): UpdateEvent {
  return { type, waiting: isWaiting(), nowMs: Date.now() };
}

function isWaiting(): boolean {
  return (registration?.waiting ?? null) !== null;
}

function handle(event: UpdateEvent): void {
  const decision = next(state, event);
  state = decision.state;
  switch (decision.effect) {
    case "apply":
      registration?.waiting?.postMessage(TAKE_OVER);
      break;
    case "check":
      void check();
      break;
    case "reload":
      location.reload();
      break;
    case "none":
      break;
  }
}

/**
 * Registering again is a no-op when the worker is there, and a second attempt
 * when an earlier install failed. A first install is its own check.
 */
async function check(): Promise<void> {
  try {
    await pageLoaded();
    const found = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      updateViaCache: "none",
    });
    adopt(found);
    if (found.active !== null) {
      await found.update();
    }
    lastError = null;
  } catch (error) {
    lastError = String(error);
  }
}

/** Storing every file competes with the first launch, so it starts after it. */
function pageLoaded(): Promise<void> {
  if (document.readyState === "complete") {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    addEventListener("load", () => resolve(), { once: true });
  });
}

function adopt(found: ServiceWorkerRegistration | undefined): void {
  if (found === undefined || found === registration) {
    return;
  }
  registration = found;
  watchInstall(found.installing);
  found.addEventListener("updatefound", () => {
    watchInstall(found.installing);
  });
}

/** A version that cannot store its files is dropped by the browser in silence. */
function watchInstall(worker: ServiceWorker | null): void {
  let installed = false;
  worker?.addEventListener("statechange", () => {
    installed ||= worker.state === "installed";
    if (worker.state === "redundant" && !installed) {
      lastError = "a new version could not be stored";
    }
  });
}
