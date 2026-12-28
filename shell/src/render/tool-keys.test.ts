import { expect, it } from "vitest";
import { sampleState } from "../dev/samples";
import { toolKeys } from "./tool-keys";

function key(index: number, changes: Parameters<typeof sampleState>[0]) {
  return toolKeys(sampleState(changes))[index];
}

it("Undo is unavailable until there is something to undo", () => {
  expect(key(0, { undo: [] })?.look).toBe("unavailable");
  expect(key(0, { undo: [{ changes: [] }] })?.look).toBe("ready");
});

it("Notes says which mode is on", () => {
  expect(key(2, { notesMode: false })).toEqual({ label: "Notes", detail: "Off", look: "ready" });
  expect(key(2, { notesMode: true })).toEqual({ label: "Notes", detail: "On", look: "on" });
});

it("Hint counts down, then is unavailable", () => {
  expect(key(3, { hintsUsed: 0 })).toEqual({ label: "Hint", detail: "3 left", look: "ready" });
  expect(key(3, { hintsUsed: 3 })).toEqual({ label: "Hint", detail: "0 left", look: "unavailable" });
});

it("Hint is absent when hints are off, and the other keys keep their places", () => {
  expect(key(3, { hintsOn: false })).toEqual({ label: "Hint", detail: "", look: "absent" });
  expect(toolKeys(sampleState({ hintsOn: false }))).toHaveLength(4);
});
