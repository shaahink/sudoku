/**
 * The one place the game state lives in the shell. `dispatch` stamps the
 * time, runs the reducer, saves, and tells the screen, in that order and in
 * the same call, so a tap is painted in the frame it lands in.
 */

import type { Core, Snapshot } from "./core";
import type { Action } from "./generated/Action";
import type { State } from "./generated/State";

export interface StoreDeps {
  /** The shell owns the clock (design.md §3). */
  now(): number;
  /** Called after every command with the exact text to store. No batching. */
  save(json: string): void;
  /** The engine threw. The last good state stays on screen and in storage. */
  onFault(error: unknown): void;
  /**
   * True when what is stored is no longer what this page put there: another
   * page has played on. Nothing more is applied or saved from this one.
   */
  stale?(): boolean;
}

export interface Store {
  state(): State;
  dispatch(action: Action): void;
  subscribe(listener: (state: State) => void): void;
}

export function createStore(core: Core, initial: Snapshot, deps: StoreDeps): Store {
  let current = initial;
  let faulted = false;
  const listeners: ((state: State) => void)[] = [];

  return {
    state: () => current.state,
    dispatch(action) {
      // After a trap the module may be unusable, so nothing more is sent to it.
      if (faulted || deps.stale?.() === true) {
        return;
      }
      try {
        current = core.apply(current, { nowMs: deps.now(), action });
      } catch (error) {
        faulted = true;
        deps.onFault(error);
        return;
      }
      deps.save(current.json);
      for (const listener of listeners) {
        listener(current.state);
      }
    },
    subscribe(listener) {
      listeners.push(listener);
    },
  };
}
