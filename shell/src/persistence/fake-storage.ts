/** Test support: a `Storage` stand-in that logs what is done to it. */

export type FakeCall = "getItem" | "setItem" | "removeItem";

export class FakeStorage {
  readonly values: Map<string, string>;
  /** Every change made, such as `set sudoku.game`. Reads are not listed. */
  readonly changes: string[] = [];
  /** Calls that throw, as a full or disabled storage does. */
  readonly failing = new Set<FakeCall>();

  constructor(values: Readonly<Record<string, string>> = {}) {
    this.values = new Map(Object.entries(values));
  }

  getItem(key: string): string | null {
    this.failIfAsked("getItem");
    return this.values.get(key) ?? null;
  }

  setItem(key: string, text: string): void {
    this.failIfAsked("setItem");
    this.changes.push(`set ${key}`);
    this.values.set(key, text);
  }

  removeItem(key: string): void {
    this.failIfAsked("removeItem");
    this.changes.push(`remove ${key}`);
    this.values.delete(key);
  }

  private failIfAsked(call: FakeCall): void {
    if (this.failing.has(call)) {
      throw new Error(`${call} refused`);
    }
  }
}
