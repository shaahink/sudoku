import { describe, expect, it } from "vitest";
import { actionFor, commits } from "./entry";

describe("actionFor", () => {
  it("sends an answer from a digit key, or a note in notes mode", () => {
    expect(actionFor("digits", 0, false)).toEqual({ type: "enter", digit: 1, kind: "answer" });
    expect(actionFor("digits", 8, true)).toEqual({ type: "enter", digit: 9, kind: "note" });
  });

  it("maps the four tools in order: undo, erase, notes, hint", () => {
    const types = [0, 1, 2, 3].map((index) => actionFor("tools", index, false)?.type);
    expect(types).toEqual(["undo", "erase", "toggleNotesMode", "requestHint"]);
  });

  it("sends nothing for a key that does not exist", () => {
    expect(actionFor("digits", 9, false)).toBeNull();
    expect(actionFor("tools", 4, false)).toBeNull();
  });
});

describe("commits", () => {
  it("acts at finger-down when set to down, and not again at lift", () => {
    expect(commits("down", { commitOn: "down" }, true)).toBe(true);
    expect(commits("up", { commitOn: "down" }, true)).toBe(false);
  });

  it("acts at lift when set to up, unless the finger slid off the key", () => {
    expect(commits("down", { commitOn: "up" }, true)).toBe(false);
    expect(commits("up", { commitOn: "up" }, true)).toBe(true);
    expect(commits("up", { commitOn: "up" }, false)).toBe(false);
  });
});
