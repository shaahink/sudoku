import type { State } from "../generated/State";

/** Time played so far: what the state holds, plus the stretch since it last advanced. */
export function playedMs(state: State, nowMs: number): number {
  const running = state.lastMs === null ? 0 : Math.max(0, nowMs - state.lastMs);
  return state.elapsedMs + running;
}

/** `m:ss`, or `h:mm:ss` past an hour. */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const seconds = String(total % 60).padStart(2, "0");
  const minutes = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);
  return hours === 0
    ? `${minutes}:${seconds}`
    : `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`;
}
