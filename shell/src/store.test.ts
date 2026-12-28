import { describe, expect, it } from "vitest";
import type { Core, Snapshot } from "./core";
import type { Command } from "./generated/Command";
import type { State } from "./generated/State";
import { createStore } from "./store";

/** A stand-in engine: it records each command and counts them in `mistakes`. */
function fakeCore(failOn: number = Infinity): { core: Core; seen: Command[] } {
  const seen: Command[] = [];
  const core: Core = {
    apply(snapshot, command) {
      seen.push(command);
      if (seen.length === failOn) {
        throw new Error("trap");
      }
      const state = { ...snapshot.state, mistakes: seen.length };
      return { json: JSON.stringify(state), state };
    },
    load: () => {
      throw new Error("not used");
    },
    lastApplyMs: () => 0,
  };
  return { core, seen };
}

const initial: Snapshot = { json: "{}", state: { mistakes: 0 } as State };

describe("createStore", () => {
  it("stamps the time, saves the exact text and tells the screen, in one call", () => {
    const { core, seen } = fakeCore();
    const saved: string[] = [];
    const shown: number[] = [];
    const store = createStore(core, initial, {
      now: () => 1234,
      save: (json) => saved.push(json),
      onFault: () => {},
    });
    store.subscribe((state) => shown.push(state.mistakes));

    store.dispatch({ type: "erase" });

    expect(seen).toEqual([{ nowMs: 1234, action: { type: "erase" } }]);
    expect(saved).toEqual([JSON.stringify({ mistakes: 1 })]);
    expect(shown).toEqual([1]);
    expect(store.state().mistakes).toBe(1);
  });

  it("applies and saves nothing once another page has played on", () => {
    const { core, seen } = fakeCore(Infinity);
    const saved: string[] = [];
    const store = createStore(core, initial, {
      now: () => 0,
      save: (json) => saved.push(json),
      onFault: () => {},
      stale: () => true,
    });
    const shown: unknown[] = [];
    store.subscribe((state) => shown.push(state));

    store.dispatch({ type: "erase" });

    expect([seen, saved, shown, store.state()]).toEqual([[], [], [], initial.state]);
  });

  it("keeps the last good state when the engine throws, and sends it nothing more", () => {
    const { core, seen } = fakeCore(2);
    const saved: string[] = [];
    const faults: unknown[] = [];
    const store = createStore(core, initial, {
      now: () => 0,
      save: (json) => saved.push(json),
      onFault: (error) => faults.push(error),
    });

    store.dispatch({ type: "erase" });
    store.dispatch({ type: "undo" });
    store.dispatch({ type: "erase" });

    expect(store.state().mistakes).toBe(1);
    expect(saved).toHaveLength(1);
    expect(faults).toHaveLength(1);
    expect(seen).toHaveLength(2);
  });
});
