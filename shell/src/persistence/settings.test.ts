import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, type Settings } from "../model";
import { FakeStorage } from "./fake-storage";
import { createGuardedStorage } from "./guarded-storage";
import { openSettings, parseSettings } from "./settings";

const HERS: Settings = { v: 1, theme: "dark", mistakesOn: false, repeatsShown: true, hintsOn: false };

function parsed(value: unknown): Settings {
  return parseSettings(JSON.stringify(value)).value;
}

describe("parseSettings", () => {
  it("replaces only the field that is missing or not allowed", () => {
    const { theme: _, ...noTheme } = HERS;
    expect(parsed(noTheme)).toEqual({ ...HERS, theme: "system" });
    expect(parsed({ ...HERS, theme: "sepia" })).toEqual({ ...HERS, theme: "system" });
    expect(parsed({ ...HERS, theme: 3 })).toEqual({ ...HERS, theme: "system" });
    expect(parsed({ ...HERS, mistakesOn: "false" })).toEqual({ ...HERS, mistakesOn: true });
    expect(parsed({ ...HERS, hintsOn: null })).toEqual({ ...HERS, hintsOn: true });
  });

  it("reads settings stored before there was a choice about repeats", () => {
    const { repeatsShown: _, ...older } = HERS;
    expect(parsed(older)).toEqual({ ...HERS, repeatsShown: false });
  });

  it("still reads the fields when the version is missing or makes no sense", () => {
    const { v: _, ...noVersion } = HERS;
    expect(parsed(noVersion)).toEqual(HERS);
    expect(parsed({ ...HERS, v: "1" })).toEqual(HERS);
    expect(parsed({ ...HERS, v: 0 })).toEqual(HERS);
  });

  it.each(["", "not json", "null", "[]", "7", '"dark"'])("gives the defaults for %j", (text) => {
    expect(parseSettings(text).value).toEqual(DEFAULT_SETTINGS);
  });
});

describe("openSettings", () => {
  it("round-trips", () => {
    const fake = new FakeStorage();
    const kept = createGuardedStorage(() => fake);
    expect(openSettings(kept).current()).toEqual(DEFAULT_SETTINGS);
    expect(openSettings(kept).update(HERS)).toBe(true);
    expect(openSettings(kept).current()).toEqual(HERS);
    expect(fake.changes).toEqual(["set sudoku.settings"]);
  });

  it("uses the defaults and writes nothing over settings from a newer version", () => {
    const newer = JSON.stringify({ ...HERS, v: 2 });
    const fake = new FakeStorage({ "sudoku.settings": newer });
    const storage = createGuardedStorage(() => fake);
    const settings = openSettings(storage);
    expect(settings.current()).toEqual(DEFAULT_SETTINGS);
    expect(settings.update(HERS)).toBe(false);
    expect(settings.current()).toEqual(HERS);
    expect(fake.changes).toEqual([]);
    expect(storage.problems()).toHaveLength(1);
  });

  it("falls back when the read is refused, and does not write over what it could not see", () => {
    const fake = new FakeStorage({ "sudoku.settings": JSON.stringify(HERS) });
    fake.failing.add("getItem");
    const settings = openSettings(createGuardedStorage(() => fake));
    expect(settings.current()).toEqual(DEFAULT_SETTINGS);
    expect(settings.update({ ...HERS, theme: "light" })).toBe(false);
    expect(fake.changes).toEqual([]);
  });

  it("applies a change whose write is refused, says so, and stores it on the next try", () => {
    const fake = new FakeStorage();
    fake.failing.add("setItem");
    const storage = createGuardedStorage(() => fake);
    const settings = openSettings(storage);
    expect(settings.update(HERS)).toBe(false);
    expect(settings.current()).toEqual(HERS);
    expect(storage.problems()).toHaveLength(1);

    fake.failing.clear();
    expect(settings.update(HERS)).toBe(true);
    expect(settings.update(HERS)).toBe(true);
    expect(fake.changes).toEqual(["set sudoku.settings"]);
  });
});
