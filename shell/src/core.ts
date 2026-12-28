/**
 * The engine: loads the WebAssembly module and wraps its two calls
 * (design.md §3, "The boundary"). JSON strings cross and nothing else.
 */

import init, { apply as wasmApply, load as wasmLoad } from "../pkg/core.js";
import wasmUrl from "../pkg/core_bg.wasm?url";
import type { Command } from "./generated/Command";
import type { Loaded } from "./generated/Loaded";
import type { State } from "./generated/State";

/**
 * A state and the exact text it came as. The text is what goes to storage,
 * so saving costs no second serialisation.
 */
export interface Snapshot {
  readonly json: string;
  readonly state: State;
}

export interface LoadedSnapshot {
  readonly snapshot: Snapshot;
  readonly migratedFrom: Loaded["migratedFrom"];
  readonly problem: Loaded["problem"];
}

export interface Core {
  /** Throws only on malformed input or a trap. Both are bugs, never play. */
  apply(snapshot: Snapshot, command: Command): Snapshot;
  /** From the raw stored string, or null on a first run. */
  load(saved: string | null): LoadedSnapshot;
  /** How long the last `apply` took, for the panel. */
  lastApplyMs(): number;
}

export async function initCore(): Promise<Core> {
  await init({ module_or_path: wasmUrl });
  let lastMs = 0;
  return {
    apply(snapshot, command) {
      const started = performance.now();
      const json = wasmApply(snapshot.json, JSON.stringify(command));
      const state = JSON.parse(json) as State;
      lastMs = performance.now() - started;
      return { json, state };
    },
    load(saved) {
      const loaded = JSON.parse(wasmLoad(saved)) as Loaded;
      const snapshot = { json: JSON.stringify(loaded.state), state: loaded.state };
      return { snapshot, migratedFrom: loaded.migratedFrom, problem: loaded.problem };
    },
    lastApplyMs: () => lastMs,
  };
}
