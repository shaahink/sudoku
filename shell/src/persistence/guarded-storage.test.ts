import { describe, expect, it } from "vitest";
import { FakeStorage } from "./fake-storage";
import { createGuardedStorage, problemLine } from "./guarded-storage";

describe("createGuardedStorage", () => {
  it("tells nothing stored from a refused read", () => {
    const fake = new FakeStorage({ a: "text" });
    const storage = createGuardedStorage(() => fake);
    expect(storage.read("a")).toEqual({ ok: true, text: "text" });
    expect(storage.read("b")).toEqual({ ok: true, text: null });
    expect(storage.problems()).toEqual([]);

    fake.failing.add("getItem");
    expect(storage.read("a")).toEqual({ ok: false });
    expect(storage.problems()).toEqual([
      { operation: "read", key: "a", reason: "Error: getItem refused", times: 1 },
    ]);
  });

  it("tells the caller a write or a remove failed, and records it", () => {
    const fake = new FakeStorage({ a: "old" });
    const storage = createGuardedStorage(() => fake);
    expect(storage.write("a", "new")).toBe(true);
    fake.failing.add("setItem").add("removeItem");
    expect(storage.write("a", "newer")).toBe(false);
    expect(storage.remove("a")).toBe(false);
    expect(fake.values.get("a")).toBe("new");
    expect(storage.problems().map((p) => p.operation)).toEqual(["write", "remove"]);
  });

  it("survives a browser where naming localStorage throws", () => {
    const storage = createGuardedStorage(() => {
      throw new Error("denied");
    });
    expect(storage.read("a")).toEqual({ ok: false });
    expect(storage.write("a", "x")).toBe(false);
    expect(storage.problems()).toHaveLength(2);
  });

  it("counts a repeated problem instead of listing it again, and announces it once", () => {
    const heard: string[] = [];
    const fake = new FakeStorage();
    fake.failing.add("setItem");
    const storage = createGuardedStorage(
      () => fake,
      (problem) => heard.push(problem.key),
    );
    storage.write("a", "1");
    storage.write("b", "1");
    storage.write("a", "2");
    expect(storage.problems().map((p) => [p.key, p.times])).toEqual([
      ["b", 1],
      ["a", 2],
    ]);
    expect(heard).toEqual(["a", "b"]);
  });

  it("keeps the list short, dropping the oldest", () => {
    const storage = createGuardedStorage(() => new FakeStorage());
    for (let n = 0; n < 50; n += 1) {
      storage.note("write", `key${n}`, "why");
    }
    expect(storage.problems()).toHaveLength(12);
    expect(storage.problems().at(-1)?.key).toBe("key49");
  });
});

describe("problemLine", () => {
  it("reads as one line, with a count only when it repeated", () => {
    const problem = { operation: "write", key: "a", reason: "full", times: 1 } as const;
    expect(problemLine(problem)).toBe("storage write refused: full (a)");
    expect(problemLine({ ...problem, times: 3 })).toBe("storage write refused: full (a) ×3");
  });
});
