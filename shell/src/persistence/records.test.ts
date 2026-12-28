import { describe, expect, it } from "vitest";
import { EMPTY_LEVEL_RECORD, EMPTY_RECORDS, type Records } from "../model";
import { FakeStorage } from "./fake-storage";
import { createGuardedStorage } from "./guarded-storage";
import { recordStarted } from "./record-events";
import { openRecords, parseRecords } from "./records";

const MASTER = { played: ["a", "b"], finished: 1, bestMs: 61_000 };
const HERS: Records = { v: 1, levels: { master: MASTER, extreme: EMPTY_LEVEL_RECORD } };

function master(record: unknown): unknown {
  return parseRecords(JSON.stringify({ v: 1, levels: { master: record } })).value.levels.master;
}

describe("parseRecords", () => {
  it("keeps the good fields of a level and empties the bad ones", () => {
    expect(master({ ...MASTER, played: "a" })).toEqual({ ...MASTER, played: [] });
    expect(master({ ...MASTER, played: ["a", 7, "a", null, "b"] })).toEqual(MASTER);
    expect(master({ ...MASTER, finished: "1" })).toEqual({ ...MASTER, finished: 0 });
    expect(master({ ...MASTER, finished: 1.5 })).toEqual({ ...MASTER, finished: 0 });
    expect(master({ ...MASTER, bestMs: -1 })).toEqual({ ...MASTER, bestMs: null });
    expect(master({ played: ["a"] })).toEqual({ played: ["a"], finished: 0, bestMs: null });
    expect(master([])).toEqual(EMPTY_LEVEL_RECORD);
  });

  it("starts a level that is not there yet as empty, which is not damage", () => {
    const text = JSON.stringify({ v: 1, levels: { master: MASTER } });
    expect(parseRecords(text)).toEqual({ value: HERS, condition: "sound" });
  });

  it("still reads the levels when the version is missing", () => {
    expect(parseRecords(JSON.stringify({ levels: { master: MASTER } }))).toEqual({
      value: HERS,
      condition: "damaged",
    });
  });

  it.each(["", "not json", "null", "[]", '{"v":1}', '{"v":1,"levels":[]}'])(
    "gives empty records for %j",
    (text) => {
      expect(parseRecords(text)).toEqual({ value: EMPTY_RECORDS, condition: "damaged" });
    },
  );
});

describe("openRecords", () => {
  it("round-trips, without setting anything aside", () => {
    const fake = new FakeStorage();
    const storage = createGuardedStorage(() => fake);
    expect(openRecords(storage).current()).toEqual(EMPTY_RECORDS);
    expect(openRecords(storage).update(HERS)).toBe(true);
    expect(openRecords(storage).current()).toEqual(HERS);
    expect(fake.changes).toEqual(["set sudoku.records"]);
  });

  it("keeps a level this build does not know, through a change and a write", () => {
    const later = { played: ["z"], finished: 4, bestMs: 5 };
    const text = JSON.stringify({ v: 1, levels: { ...HERS.levels, level9: later } });
    const fake = new FakeStorage({ "sudoku.records": text });
    const records = openRecords(createGuardedStorage(() => fake));
    records.update(recordStarted(records.current(), "extreme", "x"));
    expect(JSON.parse(fake.values.get("sudoku.records") ?? "")).toEqual({
      v: 1,
      levels: { master: MASTER, extreme: { ...EMPTY_LEVEL_RECORD, played: ["x"] }, level9: later },
    });
  });

  it("sets damaged records aside before anything replaces them", () => {
    const fake = new FakeStorage({ "sudoku.records": "not json" });
    const records = openRecords(createGuardedStorage(() => fake));
    expect(records.current()).toEqual(EMPTY_RECORDS);
    expect(fake.values.get("sudoku.corrupt.records")).toBe("not json");
    expect(records.update(HERS)).toBe(true);
    expect(fake.changes).toEqual(["set sudoku.corrupt.records", "set sudoku.records"]);
  });

  it("writes nothing over records from a newer version, but keeps count in memory", () => {
    const newer = JSON.stringify({ ...HERS, v: 2 });
    const fake = new FakeStorage({ "sudoku.records": newer });
    const records = openRecords(createGuardedStorage(() => fake));
    expect(records.current()).toEqual(EMPTY_RECORDS);
    expect(records.update(HERS)).toBe(false);
    expect(records.current()).toEqual(HERS);
    expect(fake.changes).toEqual([]);
  });

  it("does not wipe records it could not read", () => {
    const fake = new FakeStorage({ "sudoku.records": JSON.stringify(HERS) });
    fake.failing.add("getItem");
    const storage = createGuardedStorage(() => fake);
    const records = openRecords(storage);
    fake.failing.clear();
    expect(records.update(recordStarted(records.current(), "master", "c"))).toBe(false);
    expect(fake.changes).toEqual([]);
    expect(storage.problems().map((p) => p.operation)).toEqual(["read", "write"]);
  });
});
