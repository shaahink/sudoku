import { describe, expect, it } from "vitest";
import { FakeStorage } from "./fake-storage";
import { createGameSlot, type GameSlot } from "./game-slot";
import { createGuardedStorage, type GuardedStorage } from "./guarded-storage";
import type { LoadReport } from "./load-plan";

// Spacing and escapes that a parse and a rebuild would not give back.
const OLD = '{ "v":1,  "note":"caf\\u00e9 é","n":1.0 }\n';
const FINE: LoadReport = { migratedFrom: null, problem: null };

interface Rig {
  readonly fake: FakeStorage;
  readonly storage: GuardedStorage;
  readonly slot: GameSlot;
}

function rig(saved: string | null): Rig {
  const fake = new FakeStorage(saved === null ? {} : { "sudoku.game": saved });
  const storage = createGuardedStorage(() => fake);
  return { fake, storage, slot: createGameSlot(storage) };
}

describe("the game slot", () => {
  it("gives a game back byte for byte", () => {
    const { fake, storage, slot } = rig(null);
    slot.read();
    slot.settle(FINE);
    expect(slot.write(OLD)).toBe(true);
    expect(fake.values.get("sudoku.game")).toBe(OLD);
    expect(createGameSlot(storage).read()).toBe(OLD);
  });

  it("does nothing to storage on a first run or for a current save", () => {
    for (const saved of [null, OLD]) {
      const { fake, slot } = rig(saved);
      expect(slot.read()).toBe(saved);
      expect(slot.settle(FINE)).toBe("ready");
      expect(fake.changes).toEqual([]);
    }
  });

  it("copies a migrated save, as it was, before the new one is written", () => {
    const { fake, slot } = rig(OLD);
    slot.read();
    expect(slot.settle({ migratedFrom: 3, problem: null })).toBe("ready");
    slot.write("new");
    expect(fake.changes).toEqual(["set sudoku.backup.game.v3", "set sudoku.game"]);
    expect(fake.values.get("sudoku.backup.game.v3")).toBe(OLD);
    expect(fake.values.get("sudoku.game")).toBe("new");
  });

  it("writes nothing at all while the save is from a newer version", () => {
    const { fake, storage, slot } = rig(OLD);
    slot.read();
    expect(slot.settle({ migratedFrom: null, problem: "newerVersion" })).toBe("needsUpdate");
    expect(slot.write("a new game")).toBe(false);
    expect(slot.write("and another")).toBe(false);
    expect(fake.changes).toEqual([]);
    expect(fake.values.get("sudoku.game")).toBe(OLD);
    expect(storage.problems()).toEqual([
      {
        operation: "write",
        key: "sudoku.game",
        reason: "the saved game is from a newer version",
        times: 2,
      },
    ]);
  });

  it.each(["unreadable", "inconsistent"] as const)("moves an %s save aside and starts clean", (problem) => {
    const { fake, slot } = rig(OLD);
    slot.read();
    expect(slot.settle({ migratedFrom: null, problem })).toBe("startedClean");
    expect(fake.changes).toEqual(["set sudoku.corrupt.game", "remove sudoku.game"]);
    expect([...fake.values]).toEqual([["sudoku.corrupt.game", OLD]]);
    expect(slot.write("new")).toBe(true);
  });

  it("does not remove a bad save that could not be copied, or let a new game replace it", () => {
    const { fake, storage, slot } = rig(OLD);
    slot.read();
    fake.failing.add("setItem");
    slot.settle({ migratedFrom: null, problem: "unreadable" });
    expect(fake.values.get("sudoku.game")).toBe(OLD);
    expect(storage.problems().map((p) => p.key)).toEqual(["sudoku.corrupt.game"]);

    fake.failing.clear();
    expect(slot.write("new")).toBe(false);
    expect(fake.values.get("sudoku.game")).toBe(OLD);
  });

  it("notices a game another page has saved since, and not its own writes", () => {
    const { fake, slot } = rig(OLD);
    slot.read();
    slot.settle(FINE);
    expect(slot.changedElsewhere()).toBe(false);
    slot.write("mine");
    expect(slot.changedElsewhere()).toBe(false);

    fake.values.set("sudoku.game", "theirs");

    expect(slot.changedElsewhere()).toBe(true);
  });

  it("does not take its own setting aside of a bad save for another page's work", () => {
    const { slot } = rig(OLD);
    slot.read();
    slot.settle({ migratedFrom: null, problem: "unreadable" });
    expect(slot.changedElsewhere()).toBe(false);
  });

  it("refuses to write before the saved game has been checked", () => {
    const { fake, slot } = rig(OLD);
    slot.read();
    expect(slot.write("too soon")).toBe(false);
    expect(fake.changes).toEqual([]);
  });

  it("does not write over a game it could not read", () => {
    const { fake, storage, slot } = rig(OLD);
    fake.failing.add("getItem");
    expect(slot.read()).toBeNull();
    expect(slot.settle(FINE)).toBe("ready");
    expect(slot.write("new")).toBe(false);
    expect(fake.values.get("sudoku.game")).toBe(OLD);
    expect(storage.problems().map((p) => p.operation)).toEqual(["read", "write"]);
  });

  it("says so when a write is refused, and tries again on the next", () => {
    const { fake, storage, slot } = rig(null);
    slot.read();
    slot.settle(FINE);
    fake.failing.add("setItem");
    expect(slot.write("one")).toBe(false);
    expect(storage.problems()).toHaveLength(1);
    fake.failing.clear();
    expect(slot.write("two")).toBe(true);
  });
});
