/**
 * Start-up order: paint the saved game, load the engine, wire touch
 * (design.md §3). The saved game is on screen before the engine is ready.
 */

import "./touch/touch-layer.css";
import "./render/theme.css";
import "./render/layout.css";
import "./panel.css";

import { FIXED_PUZZLE } from "./bank/fixed";
import { initCore, type Core } from "./core";
import type { State } from "./generated/State";
import { installGuards, installInput } from "./input/install";
import { createPanel, installSecretTap, type Panel } from "./panel";
import { readGame, writeGame } from "./persistence/game-key";
import { showRecovery } from "./recovery";
import { formatClock, playedMs } from "./render/clock";
import { createView, type View } from "./render/view";
import { createStore, type Store } from "./store";
import { timeToPaint } from "./touch/touch-layer";
import { startUpdates } from "./update";

function nothing(): void {}

async function start(): Promise<void> {
  const root = document.getElementById("app");
  if (root === null) {
    return;
  }
  const view = createView(root);
  let removeGuards = nothing;
  const guard = (on: boolean): void => {
    removeGuards();
    removeGuards = on ? installGuards(view) : nothing;
  };
  let core: Core | null = null;
  const panel = createPanel({
    version: APP_VERSION,
    lastApplyMs: () => core?.lastApplyMs() ?? 0,
    onSwitch: (switches) => {
      guard(switches.guard);
    },
  });
  const saved = readGame(panel.log);
  paintSaved(view, saved);
  startUpdates();

  try {
    core = await initCore();
  } catch (error) {
    showRecovery(root, String(error));
    return;
  }
  const store = openStore(core, saved, { root, panel });
  store.subscribe(view.render);
  wire(view, store, panel);
  guard(panel.switches().guard);
  if (store.state().phase === "none") {
    store.dispatch(FIXED_PUZZLE);
  }
  // After every load, so time spent with the app closed is never counted.
  store.dispatch({ type: "wake" });
}

/** The saved game straight from storage, before the engine has checked it. */
function paintSaved(view: View, saved: string | null): void {
  if (saved === null) {
    return;
  }
  try {
    view.render(JSON.parse(saved) as State);
  } catch {
    // `load` names the problem once the engine is up.
  }
}

function openStore(
  core: Core,
  saved: string | null,
  ui: { root: HTMLElement; panel: Panel },
): Store {
  const loaded = core.load(saved);
  if (loaded.problem !== null) {
    ui.panel.log(`saved game not used: ${loaded.problem}`);
  }
  return createStore(core, loaded.snapshot, {
    now: () => Date.now(),
    save: (json) => {
      writeGame(json, ui.panel.log);
    },
    onFault: (error) => {
      showRecovery(ui.root, String(error));
    },
  });
}

function wire(view: View, store: Store, panel: Panel): void {
  installInput({
    view,
    state: store.state,
    dispatch: store.dispatch,
    options: () => ({ commitOn: panel.switches().commitOn }),
    onPress: (event) => {
      timeToPaint(event, panel.recordPaint);
    },
  });
  installSecretTap(view.level, panel.toggle);
  const showClock = (): void => {
    view.clock.textContent = formatClock(playedMs(store.state(), Date.now()));
  };
  store.subscribe(showClock);
  setInterval(showClock, 250);
  // iOS resumes a Home Screen app far more often than it launches one.
  document.addEventListener("visibilitychange", () => {
    store.dispatch({ type: document.hidden ? "suspend" : "wake" });
  });
  addEventListener("pagehide", () => {
    store.dispatch({ type: "suspend" });
  });
}

void start();
