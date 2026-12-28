import { afterEach, expect, it, vi } from "vitest";
import { FakeStorage } from "./fake-storage";
import { readGame, writeGame } from "./game-key";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("reads and writes the game, and reports a refusal instead of throwing", () => {
  const fake = new FakeStorage();
  vi.stubGlobal("localStorage", fake);
  const heard: string[] = [];
  const report = (message: string): void => void heard.push(message);

  writeGame("text", report);
  expect(readGame(report)).toBe("text");
  expect(heard).toEqual([]);

  fake.failing.add("getItem").add("setItem");
  writeGame("new", report);
  expect(readGame(report)).toBeNull();
  expect(heard).toEqual([
    "storage write refused: Error: setItem refused (sudoku.game)",
    "storage read refused: Error: getItem refused (sudoku.game)",
  ]);
});
