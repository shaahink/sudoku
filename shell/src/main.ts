/**
 * Start-up order: paint the saved game, start the update logic, load the
 * engine, settle the save, then wire the screens and touch (design.md §3).
 * The saved game is on screen before the engine is ready.
 */

import "./touch/touch-layer.css";
import "./render/theme.css";
import "./render/layout.css";
import "./screens/screens.css";
import "./panel.css";

import { createGames } from "./app/games";
import { createSession, type Session } from "./app/session";
import { initCore, type Core } from "./core";
import type { State } from "./generated/State";
import { installGuards, installInput } from "./input/install";
import { DEFAULT_SETTINGS, EMPTY_RECORDS, type Settings } from "./model";
import { createNotice, type Notice } from "./notice";
import { createPanel, installSecretTap, type Panel } from "./panel";
import { createGameSlot, type GameSlot } from "./persistence/game-slot";
import { createGuardedStorage, problemLine, type GuardedStorage } from "./persistence/guarded-storage";
import { askToKeepStorage } from "./persistence/keep-storage";
import type { KeptValue } from "./persistence/kept-value";
import { openRecords } from "./persistence/records";
import { openSettings } from "./persistence/settings";
import { showRecovery } from "./recovery";
import { formatClock, playedMs } from "./render/clock";
import { applyTheme } from "./render/theme";
import { createView, type View } from "./render/view";
import { createScreens, type Screens } from "./screens/screens";
import { WORDS } from "./screens/words";
import { createStore, type Store } from "./store";
import { timeToPaint } from "./touch/touch-layer";
import { startUpdates } from "./update";

interface Ui {
  readonly root: HTMLElement;
  readonly view: View;
  readonly panel: Panel;
  readonly notice: Notice;
}

function nothing(): void {}

async function start(): Promise<void> {
  const root = document.getElementById("app");
  if (root === null) {
    return;
  }
  const view = createView(root);
  const guard = guardSwitch(view);
  let core: Core | null = null;
  const panel = createPanel({
    version: APP_VERSION,
    lastApplyMs: () => core?.lastApplyMs() ?? 0,
    onSwitch: (switches) => {
      guard(switches.guard);
    },
  });
  const ui: Ui = { root, view, panel, notice: createNotice(view.app) };
  const { storage, settings, slot, saved } = openSaved(ui);
  // Before the engine, so a deploy whose engine is broken can still be replaced.
  startUpdates();

  try {
    core = await initCore();
  } catch (error) {
    showRecovery(root, String(error));
    return;
  }
  const store = openStore(core, saved, slot, ui);
  if (store === null) {
    return;
  }
  const session = openSession(store, storage, settings, ui);
  wire(store, session, ui, slot);
  guard(panel.switches().guard);
  // After every load, so time spent with the app closed is never counted.
  store.dispatch({ type: "wake" });
  if (document.hidden) {
    store.dispatch({ type: "suspend" });
  }
}

/** The magnifier guard, switched from the panel. */
function guardSwitch(view: View): (on: boolean) => void {
  let remove = nothing;
  return (on) => {
    remove();
    remove = on ? installGuards(view) : nothing;
  };
}

interface Saved {
  readonly storage: GuardedStorage;
  readonly settings: KeptValue<Settings>;
  readonly slot: GameSlot;
  readonly saved: string | null;
}

/** Her theme and her game, on screen from storage alone. */
function openSaved({ view, panel }: Ui): Saved {
  const storage = openStorage(panel);
  const settings = openSettings(storage);
  applyTheme(settings.current().theme);
  const slot = createGameSlot(storage);
  const saved = slot.read();
  paintSaved(view, saved);
  return { storage, settings, slot, saved };
}

function openStorage(panel: Panel): GuardedStorage {
  void askToKeepStorage().then((answer) => {
    panel.log(`keep storage: ${answer}`);
  });
  return createGuardedStorage(
    () => localStorage,
    (problem) => {
      panel.log(problemLine(problem));
    },
  );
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

/** Null when there is nothing to play on: the reason is already on screen. */
function openStore(core: Core, saved: string | null, slot: GameSlot, ui: Ui): Store | null {
  let loaded;
  try {
    loaded = core.load(saved);
  } catch (error) {
    showRecovery(ui.root, String(error));
    return null;
  }
  if (loaded.problem !== null) {
    ui.panel.log(`saved game not used: ${loaded.problem}`);
  }
  const outcome = slot.settle(loaded);
  if (outcome === "needsUpdate") {
    showNeedsUpdate(ui.view, loaded.snapshot.state);
    return null;
  }
  if (outcome === "startedClean") {
    ui.notice.show("aside", WORDS.savedGameSetAside);
  }
  return createStore(core, loaded.snapshot, {
    now: () => Date.now(),
    save: (json) => {
      // She is told for as long as her game is not being kept.
      if (slot.write(json)) {
        ui.notice.clear("save");
      } else {
        ui.notice.show("save", WORDS.notSaving);
      }
    },
    onFault: (error) => {
      showRecovery(ui.root, String(error));
    },
    stale: () => reloadIfPlayedElsewhere(slot),
  });
}

/**
 * Another page of the app has saved a game since this one last did. This page
 * is behind, so it starts again from what is stored instead of writing over it.
 */
function reloadIfPlayedElsewhere(slot: GameSlot): boolean {
  const behind = slot.changedElsewhere();
  if (behind) {
    location.reload();
  }
  return behind;
}

/**
 * The save is from a newer version. No store exists, so nothing can be
 * played or written over it; the one thing she can do is reload.
 */
function showNeedsUpdate(view: View, state: State): void {
  view.render(state);
  const screens = createScreens(view, {
    request: (request) => {
      if (request.type === "reload") {
        location.reload();
      }
    },
  });
  screens.render({
    state,
    settings: DEFAULT_SETTINGS,
    records: EMPTY_RECORDS,
    overlay: { kind: "needsUpdate" },
    hintStep: 0,
    version: APP_VERSION,
  });
}

function openSession(
  store: Store,
  storage: GuardedStorage,
  settings: KeptValue<Settings>,
  ui: Ui,
): Session {
  const records = openRecords(storage);
  const games = createGames({
    dispatch: store.dispatch,
    state: store.state,
    settings: () => settings.current(),
    records: () => records.current(),
    log: ui.panel.log,
  });
  let screens: Screens | null = null;
  const session = createSession({
    store,
    settings,
    records,
    games,
    version: APP_VERSION,
    paint: ui.view.render,
    render: (input) => {
      screens?.render(input);
    },
    applyTheme: (choice) => {
      applyTheme(choice);
    },
    copy: (text) => navigator.clipboard.writeText(text),
    reload: () => {
      location.reload();
    },
    hidden: () => document.hidden,
  });
  screens = createScreens(ui.view, session);
  session.show();
  return session;
}

function wire(store: Store, session: Session, { view, panel, notice }: Ui, slot: GameSlot): void {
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
  store.subscribe(({ phase }) => {
    if (phase !== "none") {
      notice.clear("aside");
    }
  });
  setInterval(showClock, 250);
  // iOS resumes a Home Screen app far more often than it launches one.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      store.dispatch({ type: "suspend" });
    } else if (!reloadIfPlayedElsewhere(slot) && !session.pageOpen()) {
      store.dispatch({ type: "wake" });
    }
  });
  addEventListener("pagehide", () => {
    store.dispatch({ type: "suspend" });
  });
}

void start();
