import { describe, expect, it } from "vitest";
import type { Action } from "../generated/Action";
import type { State } from "../generated/State";
import { DEFAULT_SETTINGS, EMPTY_RECORDS, type LevelId, type Records, type Settings } from "../model";
import type { KeptValue } from "../persistence/kept-value";
import type { ScreenInput } from "../screens/contract";
import type { Store } from "../store";
import type { StartResult } from "./games";
import { createSession, type Session } from "./session";

function kept<T>(initial: T): KeptValue<T> {
  let value = initial;
  return {
    current: () => value,
    update: (next) => {
      value = next;
      return true;
    },
  };
}

const GAME = { phase: "playing", level: "master", puzzleId: "a", elapsedMs: 0 } as State;

class Rig {
  readonly sent: Action["type"][] = [];
  readonly shown: ScreenInput[] = [];
  readonly painted: number[] = [];
  readonly themes: string[] = [];
  readonly settings = kept<Settings>(DEFAULT_SETTINGS);
  readonly records = kept<Records>(EMPTY_RECORDS);
  readonly restarts: number[] = [];
  readonly starts: LevelId[] = [];
  isHidden = false;
  /** When set, a start waits for this instead of ending at once. */
  loading: Promise<void> | null = null;
  state: State = GAME;
  result: StartResult = "started";
  copyFails = false;
  reloads = 0;
  private listener: (state: State) => void = () => undefined;

  open(): Session {
    const store: Store = {
      state: () => this.state,
      dispatch: (action) => {
        this.sent.push(action.type);
      },
      subscribe: (listener) => {
        this.listener = listener;
      },
    };
    return createSession({
      store,
      settings: this.settings,
      records: this.records,
      games: {
        start: async (level) => {
          this.starts.push(level);
          await this.loading;
          return this.result;
        },
        restart: () => {
          this.restarts.push(1);
        },
      },
      version: "v-test",
      paint: (_state, hintStep) => {
        this.painted.push(hintStep);
      },
      render: (input) => {
        this.shown.push(input);
      },
      applyTheme: (choice) => {
        this.themes.push(choice);
      },
      copy: () => (this.copyFails ? Promise.reject(new Error("refused")) : Promise.resolve()),
      reload: () => {
        this.reloads += 1;
      },
      hidden: () => this.isHidden,
    });
  }

  /** The store telling its listeners about a new state. */
  becomes(state: State): void {
    this.state = state;
    this.listener(state);
  }

  last(): ScreenInput | undefined {
    return this.shown.at(-1);
  }
}

/** Lets the promises a request started run to their end. */
async function settled(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe("pages and the clock", () => {
  it("stops the clock while a page is open and starts it when the page closes", () => {
    const rig = new Rig();
    const session = rig.open();

    session.request({ type: "open", overlay: { kind: "menu" } });
    expect(session.pageOpen()).toBe(true);
    expect(rig.sent).toEqual(["suspend"]);
    expect(rig.last()?.overlay).toEqual({ kind: "menu" });

    session.request({ type: "close" });
    expect(session.pageOpen()).toBe(false);
    expect(rig.sent).toEqual(["suspend", "wake"]);
    expect(rig.last()?.overlay).toBeNull();
  });

  it("keeps the menu open, and the clock stopped, when a setting changes", () => {
    const rig = new Rig();
    const session = rig.open();
    session.request({ type: "open", overlay: { kind: "menu" } });

    session.request({ type: "setMistakes", on: false });
    session.request({ type: "setRepeats", on: true });
    session.request({ type: "setHints", on: false });
    session.request({ type: "setTheme", theme: "light" });

    expect(rig.settings.current()).toEqual({ ...DEFAULT_SETTINGS, mistakesOn: false, repeatsShown: true, hintsOn: false, theme: "light" });
    expect(rig.themes).toEqual(["light"]);
    expect(session.pageOpen()).toBe(true);
    expect(rig.sent).toEqual(["suspend"]);
  });

  it("sends her pause and resume to the game", () => {
    const rig = new Rig();
    const session = rig.open();

    session.request({ type: "pause" });
    session.request({ type: "resume" });

    expect(rig.sent).toEqual(["pause", "resume"]);
  });
});

describe("new game and restart", () => {
  it("closes the page and restarts through the games", () => {
    const rig = new Rig();
    const session = rig.open();
    session.request({ type: "open", overlay: { kind: "confirmRestart" } });

    session.request({ type: "restart" });

    expect(rig.restarts).toHaveLength(1);
    expect(session.pageOpen()).toBe(false);
  });

  it("opens the run-out page, with the clock stopped, when the level has no puzzle left", async () => {
    const rig = new Rig();
    rig.result = "runOut";
    const session = rig.open();

    session.request({ type: "newGame", level: "extreme" });
    await settled();

    expect(rig.last()?.overlay).toEqual({ kind: "noPuzzlesLeft", level: "extreme", why: "runOut" });
    expect(rig.sent).toEqual(["suspend"]);
  });

  it("says so over the game, with the clock stopped, when a level's puzzles cannot be loaded", async () => {
    const rig = new Rig();
    rig.result = "unavailable";
    const session = rig.open();

    session.request({ type: "newGame", level: "master" });
    await settled();

    expect(rig.last()?.overlay).toEqual({ kind: "noPuzzlesLeft", level: "master", why: "unavailable" });
    expect(rig.sent).toEqual(["suspend"]);
  });

  it("starts one game when she taps twice while the puzzles load", async () => {
    const rig = new Rig();
    const { promise, resolve: loaded } = Promise.withResolvers<void>();
    rig.loading = promise;
    const session = rig.open();

    session.request({ type: "newGame", level: "master" });
    session.request({ type: "newGame", level: "master" });
    loaded();
    await settled();

    expect(rig.starts).toEqual(["master"]);
  });

  it("keeps a new game's clock stopped when she opened the menu while the puzzles loaded", async () => {
    const rig = new Rig();
    const { promise, resolve: loaded } = Promise.withResolvers<void>();
    rig.loading = promise;
    const session = rig.open();

    session.request({ type: "newGame", level: "master" });
    session.request({ type: "open", overlay: { kind: "menu" } });
    loaded();
    await settled();

    expect(rig.sent).toEqual(["suspend", "suspend"]);
  });

  it("does not start the clock when a page closes while the app is in the background", () => {
    const rig = new Rig();
    const session = rig.open();
    session.request({ type: "open", overlay: { kind: "menu" } });
    rig.isHidden = true;

    session.request({ type: "close" });

    expect(rig.sent).toEqual(["suspend"]);
  });
});

describe("records", () => {
  it("counts a win before the screen that shows it is drawn", () => {
    const rig = new Rig();
    rig.open();

    rig.becomes({ ...GAME, phase: "won", elapsedMs: 61_000 });

    expect(rig.records.current().levels.master).toEqual({ played: ["a"], finished: 1, bestMs: 61_000 });
    expect(rig.last()?.records.levels.master.bestMs).toBe(61_000);
  });

  it("says on the menu how copying went", async () => {
    const rig = new Rig();
    const session = rig.open();
    session.request({ type: "open", overlay: { kind: "menu" } });

    session.request({ type: "copyRecords" });
    await settled();
    expect(rig.last()?.overlay).toEqual({ kind: "menu", copy: "done" });

    rig.copyFails = true;
    session.request({ type: "copyRecords" });
    await settled();
    expect(rig.last()?.overlay).toEqual({ kind: "menu", copy: "failed" });
  });
});

describe("a hint on show", () => {
  const step = { technique: "nakedSingle" } as unknown as import("../generated/Step").Step;
  const WITH_HINT = { ...GAME, hint: { kind: "chain", steps: [step, step, step] } } as State;

  it("moves between the steps of a chain without sending the game anything, so no time is dropped", () => {
    const rig = new Rig();
    const session = rig.open();
    rig.becomes(WITH_HINT);

    session.request({ type: "hintStep", step: 2 });

    expect(rig.painted.at(-1)).toBe(2);
    expect(rig.last()?.hintStep).toBe(2);
    expect(rig.sent).toEqual([]);
  });

  it("starts a new hint at its first step", () => {
    const rig = new Rig();
    const session = rig.open();
    rig.becomes(WITH_HINT);
    session.request({ type: "hintStep", step: 2 });

    rig.becomes({ ...GAME, hint: null });
    rig.becomes({ ...WITH_HINT, hintsUsed: 2 });

    expect(rig.painted.at(-1)).toBe(0);
  });

  it("sends her dismissal to the game", () => {
    const rig = new Rig();
    rig.open().request({ type: "dismissHint" });
    expect(rig.sent).toEqual(["dismissHint"]);
  });
});

it("reloads when asked", () => {
  const rig = new Rig();
  rig.open().request({ type: "reload" });
  expect(rig.reloads).toBe(1);
});
