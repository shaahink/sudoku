/**
 * Whole games in the browser: what is seeded before the app opens, what a
 * finger does in it, and what is read back, from the screen first.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page } from "@playwright/test";
import type { State } from "../../src/generated/State";
import type { LevelId, Records, Settings } from "../../src/model";
import { tapCell, tapDigit } from "./touch";

export const TOOL = { undo: 0, erase: 1, notes: 2, hint: 3 } as const;

/** A fixed time for the page's clock, so elapsed times are exact. */
export const START = Date.UTC(2027, 0, 4, 9, 0, 0);

const FILES: Readonly<Record<LevelId, string>> = { master: bankFile("master"), extreme: bankFile("extreme") };

function bankFile(level: string): string {
  return readFileSync(fileURLToPath(new URL(`../../public/bank/${level}.txt`, import.meta.url)), "utf8");
}

export interface Puzzle {
  readonly id: string;
  readonly givens: string;
  readonly solution: string;
}

export function puzzles(level: LevelId): Puzzle[] {
  return FILES[level]
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [id = "", givens = "", solution = ""] = line.split(" ");
      return { id, givens, solution };
    });
}

/** The puzzle at a place in the file, from 0. */
export function puzzle(level: LevelId, place: number): Puzzle {
  return at(puzzles(level), place);
}

/** The cells she has to fill, in reading order. */
export function openCells({ givens }: Pick<Puzzle, "givens">): number[] {
  return [...givens].flatMap((given, index) => (given === "0" ? [index] : []));
}

/** An element that must be there: `noUncheckedIndexedAccess` without a cast. */
export function at<T>(list: readonly T[], index: number): T {
  const found = list[index];
  if (found === undefined) {
    throw new Error(`nothing at ${index}`);
  }
  return found;
}

export function right(solution: string, index: number): number {
  return Number(solution[index]);
}

/** Any digit but the right one. `other` picks among them. */
export function wrong(solution: string, index: number, other = 1): number {
  return ((right(solution, index) - 1 + other) % 9) + 1;
}

/** The right answers everywhere but in the cells left open. */
export function answersExcept(from: Puzzle, left: readonly number[]): string {
  return [...from.givens]
    .map((given, index) => (given !== "0" || left.includes(index) ? "0" : from.solution[index]))
    .join("");
}

/** A saved game of the first Master puzzle, nothing entered, mistakes and hints on. */
export function savedGame(changes: Partial<State> = {}): State {
  const { id, givens, solution } = puzzle("master", 0);
  return {
    v: 1,
    phase: "playing",
    level: "master",
    puzzleId: id,
    givens,
    solution,
    answers: "0".repeat(81),
    notes: Array.from({ length: 81 }, () => 0),
    selected: null,
    notesMode: false,
    mistakesOn: true,
    repeatsShown: false,
    hintsOn: true,
    mistakes: 0,
    hintsUsed: 0,
    elapsedMs: 0,
    lastMs: null,
    undo: [],
    hint: null,
    ...changes,
  };
}

export interface Seed {
  readonly game?: State | string;
  readonly records?: Records;
  readonly settings?: Partial<Settings>;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}

/**
 * Stores the seed once, before the app's first start, and opens the app at
 * the fixed time. A reload finds what the app itself left, or removed.
 */
export async function open(page: Page, seed: Seed = {}): Promise<void> {
  const items: Record<string, string> = {};
  if (seed.game !== undefined) {
    items["sudoku.game"] = asText(seed.game);
  }
  if (seed.records !== undefined) {
    items["sudoku.records"] = asText(seed.records);
  }
  if (seed.settings !== undefined) {
    items["sudoku.settings"] = asText({ v: 1, theme: "system", mistakesOn: true, hintsOn: true, ...seed.settings });
  }
  await page.addInitScript((seeds) => {
    if (sessionStorage.getItem("seeded") === null) {
      sessionStorage.setItem("seeded", "yes");
      for (const [key, text] of Object.entries(seeds)) {
        localStorage.setItem(key, text);
      }
    }
  }, items);
  await page.clock.setFixedTime(START);
  await page.goto("/");
  await ready(page);
}

/** The engine is up: the clock is written only once there is a store, and a newer save has none. */
export async function ready(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector(".clock")?.textContent !== "" ||
          document.querySelector('[data-screen="needsUpdate"]') !== null,
      ),
    )
    .toBe(true);
}

export async function reload(page: Page): Promise<void> {
  await page.reload();
  await ready(page);
}

export async function timeIs(page: Page, afterStartMs: number): Promise<void> {
  await page.clock.setFixedTime(START + afterStartMs);
}

export function stored(page: Page, key: string): Promise<string | null> {
  return page.evaluate((name) => localStorage.getItem(name), key);
}

export async function state(page: Page): Promise<State> {
  return JSON.parse((await stored(page, "sudoku.game")) ?? "null") as State;
}

export async function records(page: Page): Promise<Records> {
  return JSON.parse((await stored(page, "sudoku.records")) ?? "null") as Records;
}

export function cell(page: Page, index: number): Locator {
  return page.locator(".cell").nth(index);
}

/** The digits on the board as she sees them, 0 for an empty cell. */
export function grid(page: Page): Promise<string> {
  return page
    .locator(".cell .value")
    .evaluateAll((values) => values.map((value) => value.textContent || "0").join(""));
}

/** The small digits drawn in one cell, together: "27". */
export async function notesIn(page: Page, index: number): Promise<string> {
  return (await cell(page, index).locator(".notes").textContent()) ?? "";
}

export function screen(page: Page, id: string): Locator {
  return page.locator(`[data-screen="${id}"]`);
}

/** A button of the screen on show. The status band's two are `openMenu` and `pause`. */
export function button(page: Page, name: string): Locator {
  return page.locator(".screen, .recovery").getByRole("button", { name, exact: true });
}

/** A finger at the middle of an element: whatever is on top there takes the tap. */
export async function tapOn(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  const box = await target.boundingBox();
  if (box === null) {
    throw new Error("the target is not on the page");
  }
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

export function tapButton(page: Page, name: string): Promise<void> {
  return tapOn(page, button(page, name));
}

export async function openMenu(page: Page): Promise<void> {
  await tapOn(page, page.locator(".status .menu"));
  await expect(screen(page, "menu")).toBeVisible();
}

export async function pause(page: Page): Promise<void> {
  await tapOn(page, page.locator(".status .pause"));
  await expect(screen(page, "paused")).toBeVisible();
}

/** One option of a menu row, by the row's label: "Mistakes", "Off". */
export function option(page: Page, label: string, name: string): Locator {
  return page.locator(".choice", { hasText: label }).getByRole("button", { name, exact: true });
}

export async function enter(page: Page, index: number, digit: number): Promise<void> {
  await tapCell(page, index);
  await tapDigit(page, digit);
}

/** The browser under test never hides a page, so the page is told that it did. */
export async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { configurable: true, value });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: value ? "hidden" : "visible" });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  }, hidden);
}

/** Long enough for the clock on screen to have been written again (every 250 ms). */
export async function clockTicks(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const clock = document.querySelector(".clock");
        if (clock === null) {
          resolve();
          return;
        }
        // Each write replaces the text node, even with the same words.
        new MutationObserver((_, observer) => {
          observer.disconnect();
          resolve();
        }).observe(clock, { childList: true });
      }),
  );
}

type HintSample = "hiddenSingle" | "nineSteps" | "nakedPair";

/** A board from the engine's own samples on which a hint is this one, before it is asked for. */
export function beforeHint(name: HintSample): State {
  const path = fileURLToPath(new URL("../../src/dev/hint-samples.json", import.meta.url));
  const samples = JSON.parse(readFileSync(path, "utf8")) as Record<HintSample, State>;
  return { ...samples[name], hint: null, hintsUsed: 0, selected: null, lastMs: null };
}

export interface Named {
  readonly cell: number;
  readonly digit: number;
}

/** The digit and cell a hint's last step names, read from its sentence. */
export async function named(page: Page): Promise<Named> {
  const words = (await screen(page, "hint").locator(".screen-text").textContent()) ?? "";
  const [, digit, row, column] = /So (\d) goes in row (\d), column (\d)\./.exec(words) ?? [];
  if (digit === undefined) {
    throw new Error(`no digit and cell in: ${words}`);
  }
  return { digit: Number(digit), cell: (Number(row) - 1) * 9 + Number(column) - 1 };
}

/** Steps a hint on show forward to its last step. */
export async function toLastStep(page: Page): Promise<void> {
  const hint = screen(page, "hint");
  await expect(hint).toBeVisible();
  while ((await button(page, "Next").count()) > 0) {
    const title = (await hint.locator("h1").textContent()) ?? "";
    await tapButton(page, "Next");
    await expect(hint.locator("h1")).not.toHaveText(title);
  }
}
