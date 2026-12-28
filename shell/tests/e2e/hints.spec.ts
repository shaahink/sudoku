import { expect, test } from "@playwright/test";
import {
  at,
  beforeHint,
  button,
  cell,
  enter,
  grid,
  named,
  notesIn,
  open,
  openCells,
  pause,
  puzzle,
  right,
  savedGame,
  screen,
  state,
  tapButton,
  toLastStep,
  TOOL,
  wrong,
} from "./game";
import { tapTool } from "./touch";

const FIRST = puzzle("master", 0);
const OPEN = openCells(FIRST);
/** On this board the engine needs nine steps to reach a digit. */
const LONG = beforeHint("nineSteps");

test("a hint says a sentence and rings its cell, and entering the digit it names clears it", async ({ page }) => {
  await open(page, { game: savedGame() });
  const hint = screen(page, "hint");
  const left = page.locator(".tool").nth(TOOL.hint);
  await expect(left).toContainText("3 left");
  await tapTool(page, TOOL.hint);
  await expect(hint).toBeVisible();
  await expect(left).toContainText("2 left");
  await toLastStep(page);

  const { cell: index, digit } = await named(page);
  await expect(cell(page, index)).toHaveClass(/cited/);
  expect(await cell(page, index).evaluate((one) => getComputedStyle(one, "::after").borderStyle)).toBe("solid");
  expect(digit).toBe(right(FIRST.solution, index));

  await enter(page, index, digit);
  await expect(cell(page, index).locator(".value")).toHaveText(String(digit));
  await expect(cell(page, index)).toHaveClass(/answer/);
  await expect(hint).toHaveCount(0);
  await expect(page.locator(".cell.cited")).toHaveCount(0);
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 0/3");
});

test("three hints a game: each names a right digit, and the fourth request does nothing", async ({ page }) => {
  await open(page, { game: savedGame() });
  const left = page.locator(".tool").nth(TOOL.hint);
  for (const count of ["2 left", "1 left", "0 left"]) {
    await tapTool(page, TOOL.hint);
    await toLastStep(page);
    await expect(left).toContainText(count);
    const { cell: index, digit } = await named(page);
    expect(digit).toBe(right(FIRST.solution, index));
    await enter(page, index, digit);
    await expect(screen(page, "hint")).toHaveCount(0);
  }
  const before = await state(page);
  await tapTool(page, TOOL.hint);
  await expect(page.locator(".tool.pressed")).toHaveCount(0);
  await expect(screen(page, "hint")).toHaveCount(0);
  await expect(left).toContainText("0 left");
  expect(await state(page)).toEqual(before);
});

test("asking again while a hint is up is the same hint, and closing it does not give it back", async ({ page }) => {
  await open(page, { game: LONG });
  const left = page.locator(".tool").nth(TOOL.hint);
  await tapTool(page, TOOL.hint);
  await tapButton(page, "Next");
  await expect(screen(page, "hint").locator("h1")).toHaveText("Step 2 of 9");
  await tapTool(page, TOOL.hint);
  await expect(screen(page, "hint").locator("h1")).toHaveText("Step 2 of 9");
  await expect(left).toContainText("2 left");
  await tapButton(page, "Close");
  await expect(screen(page, "hint")).toHaveCount(0);
  await expect(page.locator(".cell.cited")).toHaveCount(0);
  await expect(left).toContainText("2 left");
});

test("a long hint steps forward and back, and only its last step names a digit and a cell", async ({ page }) => {
  await open(page, { game: LONG });
  await tapTool(page, TOOL.hint);
  const hint = screen(page, "hint");
  const title = hint.locator("h1");
  const words = hint.locator(".screen-text");
  const cited = () =>
    page
      .locator(".cell")
      .evaluateAll((cells) => cells.flatMap((one, index) => (one.classList.contains("cited") ? [index] : [])));
  const told: { words: string | null; cited: number[] }[] = [];
  const chain = (await state(page)).hint;
  const steps = chain?.kind === "chain" ? chain.steps : [];
  expect(steps.length).toBe(9);

  await expect(button(page, "Back")).toHaveCount(0);
  for (const [index, step] of steps.entries()) {
    await expect(title).toHaveText(`Step ${index + 1} of 9`);
    const now = { words: await words.textContent(), cited: await cited() };
    expect(now.cited).toEqual(step.pattern.map((part) => part.cell).toSorted((a, b) => a - b));
    expect(/So \d goes in/.test(now.words ?? "")).toBe(index === steps.length - 1);
    told.push(now);
    if (index < steps.length - 1) {
      await tapButton(page, "Next");
    }
  }
  await expect(button(page, "Next")).toHaveCount(0);
  const last = await named(page);
  expect(last.digit).toBe(right(LONG.solution, last.cell));

  for (const [index, step] of [...told.entries()].slice(0, -1).toReversed()) {
    await tapButton(page, "Back");
    await expect(title).toHaveText(`Step ${index + 1} of 9`);
    expect({ words: await words.textContent(), cited: await cited() }).toEqual(step);
  }

  // Answered from an early step: the digit is right all the same, and the hint is over.
  await enter(page, last.cell, last.digit);
  await expect(cell(page, last.cell)).toHaveClass(/answer/);
  await expect(hint).toHaveCount(0);
});

test("a hint's candidates stand in for her notes only while it is up", async ({ page }) => {
  const notes = LONG.givens.split("").map((given, index) => (given === "0" && LONG.answers[index] === "0" ? 0b1 : 0));
  await open(page, { game: { ...LONG, notes } });
  await tapTool(page, TOOL.hint);
  const hint = (await state(page)).hint;
  const first = hint?.kind === "chain" ? hint.steps[0]?.pattern[0] : undefined;
  if (first === undefined) {
    throw new Error("no hint");
  }
  const candidates = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => (first.candidates >> (digit - 1)) & 1).join("");
  expect(await notesIn(page, first.cell)).toBe(candidates);
  await tapButton(page, "Close");
  await expect(page.locator(".cell.cited")).toHaveCount(0);
  expect(await notesIn(page, first.cell)).toBe("1");
  expect((await state(page)).notes).toEqual(notes);
});

test("with mistakes off and a wrong digit down, a hint says so, names no cell and costs nothing", async ({ page }) => {
  await open(page, { game: savedGame({ mistakesOn: false }) });
  const mistake = at(OPEN, 7);
  await enter(page, mistake, wrong(FIRST.solution, mistake));
  await tapTool(page, TOOL.hint);
  const hint = screen(page, "hint");
  await expect(hint).toContainText("Something on the board is wrong");
  await expect(hint).not.toContainText(/row \d|column \d|box/);
  await expect(page.locator(".cell.cited")).toHaveCount(0);
  await expect(page.locator(".tool").nth(TOOL.hint)).toContainText("3 left");
  await expect(cell(page, mistake)).toHaveClass("cell answer selected");

  // Put right, the same request is a real hint.
  await enter(page, mistake, right(FIRST.solution, mistake));
  await expect(hint).toHaveCount(0);
  await tapTool(page, TOOL.hint);
  await expect(page.locator(".cell.cited").first()).toBeVisible();
  await expect(page.locator(".tool").nth(TOOL.hint)).toContainText("2 left");
});

test("with mistakes on, a red digit does not stop a hint or make it wrong", async ({ page }) => {
  await open(page, { game: savedGame() });
  await tapTool(page, TOOL.hint);
  await toLastStep(page);
  const target = await named(page);
  await tapButton(page, "Close");

  // The red digit is in the very cell the next hint is about.
  await enter(page, target.cell, wrong(FIRST.solution, target.cell));
  await tapTool(page, TOOL.hint);
  await toLastStep(page);
  expect(await named(page)).toEqual(target);
  await enter(page, target.cell, target.digit);
  await expect(cell(page, target.cell)).toHaveClass(/answer/);
});

test("a hint is off the page while the game is paused", async ({ page }) => {
  await open(page, { game: LONG });
  const board = await grid(page);
  await tapTool(page, TOOL.hint);
  await expect(screen(page, "hint")).toBeVisible();
  await pause(page);
  await expect(screen(page, "hint")).toHaveCount(0);
  await expect(page.locator(".cell.cited")).toHaveCount(0);
  await tapButton(page, "Resume");
  await expect(screen(page, "hint")).toBeVisible();
  await tapButton(page, "Close");
  expect(await grid(page)).toBe(board);
});
