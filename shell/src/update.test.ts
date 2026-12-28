import { describe, expect, it } from "vitest";
import {
  CHECK_EVERY_MS,
  initialState,
  next,
  startUpdates,
  updateStatus,
  type Effect,
  type UpdateEvent,
  type UpdateState,
} from "./update";

const T0 = 1_000_000;

function shown(waiting: boolean, nowMs: number = T0): UpdateEvent {
  return { type: "shown", waiting, nowMs };
}

function started(waiting: boolean, nowMs: number = T0): UpdateEvent {
  return { type: "started", waiting, nowMs };
}

/** Runs the events in order and returns what each one caused. */
function play(from: UpdateState, ...events: UpdateEvent[]): Effect[] {
  let state = from;
  return events.map((event) => {
    const decision = next(state, event);
    state = decision.state;
    return decision.effect;
  });
}

const controlled = initialState(true, true);
const firstVisit = initialState(false, true);

describe("looking for a new version", () => {
  it("asks at start-up, then at most once every five minutes", () => {
    expect(
      play(
        controlled,
        started(false, T0),
        shown(false, T0 + 1),
        shown(false, T0 + CHECK_EVERY_MS - 1),
        shown(false, T0 + CHECK_EVERY_MS),
        shown(false, T0 + CHECK_EVERY_MS + 1),
      ),
    ).toEqual(["check", "none", "none", "check", "none"]);
  });

  it("never asks because she touched or left", () => {
    expect(play(controlled, { type: "touched" }, { type: "hidden" })).toEqual(["none", "none"]);
  });
});

describe("applying a waiting version", () => {
  it("applies one found at start-up", () => {
    expect(play(controlled, started(true))).toEqual(["apply"]);
  });

  it("leaves it waiting at start-up if she is already playing", () => {
    expect(play(controlled, { type: "touched" }, started(true))).toEqual(["none", "check"]);
  });

  it("applies one on becoming visible, however recent the last check", () => {
    expect(
      play(controlled, started(false), { type: "touched" }, { type: "hidden" }, shown(true, T0 + 1)),
    ).toEqual(["check", "none", "none", "apply"]);
  });

  it("asks again on the next return if the worker did not take over", () => {
    expect(play(controlled, shown(true), { type: "hidden" }, shown(true, T0 + 1))).toEqual([
      "apply",
      "none",
      "apply",
    ]);
  });
});

describe("reloading into the new version", () => {
  const takenOver: UpdateEvent = { type: "controllerChanged" };

  it("reloads when the new worker takes over, and only once per page life", () => {
    expect(play(controlled, shown(true), takenOver, takenOver, shown(false), shown(true))).toEqual([
      "apply",
      "reload",
      "none",
      "none",
      "none",
    ]);
  });

  it("does not reload when the first worker of a first install takes control", () => {
    expect(play(firstVisit, started(false), takenOver)).toEqual(["check", "none"]);
  });

  it("does reload for an update that arrives in the same page life as the install", () => {
    expect(play(firstVisit, takenOver, shown(true), takenOver)).toEqual(["none", "apply", "reload"]);
  });

  it("holds the reload if she touched first, until she leaves and returns", () => {
    expect(
      play(controlled, shown(true), { type: "touched" }, takenOver, { type: "hidden" }, shown(false)),
    ).toEqual(["apply", "none", "none", "none", "reload"]);
  });

  it("holds the reload while the app is hidden", () => {
    expect(play(controlled, { type: "hidden" }, takenOver, shown(false))).toEqual([
      "none",
      "none",
      "reload",
    ]);
  });
});

describe("in development", () => {
  it("does nothing: no worker is looked for or registered", () => {
    // Node has no `navigator.serviceWorker`, `document` or `addEventListener`, so any step would throw.
    startUpdates();
    expect(updateStatus()).toEqual({
      controlled: false,
      waiting: false,
      lastCheckAt: null,
      lastError: null,
    });
  });
});
