import { expect, test, type Page } from "@playwright/test";
import {
  answersExcept,
  at,
  cell,
  enter,
  grid,
  notesIn,
  open,
  openCells,
  puzzle,
  right,
  savedGame,
  state,
  TOOL,
  wrong,
} from "./game";
import { tapCell, tapDigit, tapTool } from "./touch";

const FIRST = puzzle("master", 0);
const OPEN = openCells(FIRST);

const row = (index: number) => Math.floor(index / 9);
const column = (index: number) => index % 9;
const box = (index: number) => Math.floor(row(index) / 3) * 3 + Math.floor(column(index) / 3);

function peerOf(target: number, index: number): boolean {
  return row(target) === row(index) || column(target) === column(index) || box(target) === box(index);
}

/** The first open cell that passes, so the test says why each cell was chosen. */
function openCell(passes: (index: number) => boolean): number {
  return at(OPEN.filter(passes), 0);
}

async function pencil(page: Page, index: number, digits: readonly number[]): Promise<void> {
  await tapCell(page, index);
  for (const digit of digits) {
    await tapDigit(page, digit);
  }
}

test("an answer cleans its digit from the notes of its row, column and box, and undo puts them back", async ({
  page,
}) => {
  const target = at(OPEN, 12);
  const digit = right(FIRST.solution, target);
  const other = wrong(FIRST.solution, target);
  const sameRow = openCell((one) => one !== target && row(one) === row(target) && box(one) !== box(target));
  const sameColumn = openCell((one) => column(one) === column(target) && box(one) !== box(target));
  const sameBox = openCell(
    (one) => box(one) === box(target) && row(one) !== row(target) && column(one) !== column(target),
  );
  const unrelated = openCell((one) => !peerOf(target, one));
  const both = [digit, other].toSorted().join("");

  await open(page, { game: savedGame() });
  await tapTool(page, TOOL.notes);
  for (const index of [target, sameRow, sameColumn, sameBox, unrelated]) {
    await pencil(page, index, [digit, other]);
    expect(await notesIn(page, index)).toBe(both);
  }
  const before = await state(page);
  await tapTool(page, TOOL.notes);
  await enter(page, target, digit);

  await expect(cell(page, target).locator(".value")).toHaveText(String(digit));
  expect(await notesIn(page, target)).toBe("");
  for (const index of [sameRow, sameColumn, sameBox]) {
    expect(await notesIn(page, index)).toBe(String(other));
  }
  expect(await notesIn(page, unrelated)).toBe(both);

  await tapTool(page, TOOL.undo);
  await expect(cell(page, target).locator(".value")).toHaveText("");
  for (const index of [target, sameRow, sameColumn, sameBox, unrelated]) {
    expect(await notesIn(page, index)).toBe(both);
  }
  const after = await state(page);
  expect(after.notes).toEqual(before.notes);
  expect(after.answers).toBe(before.answers);
});

test("notes mode looks different on the selected cell, the digit keys and the Notes key", async ({ page }) => {
  await open(page, { game: savedGame({ selected: at(OPEN, 0) }) });
  const look = () =>
    page.evaluate(() =>
      [".cell.selected", ".key", ".tool:nth-child(3)"].map((selector) => {
        const found = document.querySelector(selector);
        if (found === null) {
          return "missing";
        }
        const { color, backgroundColor, fontSize, outlineStyle, boxShadow } = getComputedStyle(found);
        return [color, backgroundColor, fontSize, outlineStyle, boxShadow].join(" ");
      }),
    );
  const notes = page.locator(".tool").nth(TOOL.notes);
  const off = await look();
  await expect(notes).toContainText("Off");
  await tapTool(page, TOOL.notes);
  await expect(notes).toContainText("On");
  const on = await look();
  for (const [index, name] of ["cell", "digit keys", "Notes key"].entries()) {
    expect(on[index], name).not.toBe(off[index]);
  }
  await tapTool(page, TOOL.notes);
  expect(await look()).toEqual(off);
});

test("erase clears a cell in one step, whether it holds an answer or notes", async ({ page }) => {
  const noted = at(OPEN, 0);
  const answered = at(OPEN, 5);
  await open(page, { game: savedGame() });
  await tapTool(page, TOOL.notes);
  await pencil(page, noted, [2, 5, 8]);
  await tapTool(page, TOOL.erase);
  expect(await notesIn(page, noted)).toBe("");
  await tapTool(page, TOOL.undo);
  expect(await notesIn(page, noted)).toBe("258");
  await tapTool(page, TOOL.notes);

  await enter(page, answered, wrong(FIRST.solution, answered));
  await expect(cell(page, answered)).toHaveClass(/wrong/);
  await tapTool(page, TOOL.erase);
  await expect(cell(page, answered).locator(".value")).toHaveText("");
  await expect(cell(page, answered)).not.toHaveClass(/wrong/);
  // The mistake was made: taking it back does not uncount it.
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 1/3");
});

test("with mistakes on, a wrong digit takes no notes with it and a right one is settled", async ({ page }) => {
  const target = at(OPEN, 12);
  const slip = wrong(FIRST.solution, target);
  const neighbour = openCell((one) => one !== target && row(one) === row(target));
  await open(page, { game: savedGame() });
  await tapTool(page, TOOL.notes);
  await pencil(page, neighbour, [slip]);
  await pencil(page, target, [slip]);
  await tapTool(page, TOOL.notes);

  await tapDigit(page, slip);
  await expect(cell(page, target)).toHaveClass(/wrong/);
  expect(await notesIn(page, neighbour)).toBe(String(slip));
  await tapTool(page, TOOL.undo);
  expect(await notesIn(page, target)).toBe(String(slip));

  const digit = right(FIRST.solution, target);
  await tapDigit(page, digit);
  await expect(cell(page, target)).toHaveClass(/answer/);
  await tapTool(page, TOOL.erase);
  await tapDigit(page, slip);
  await tapDigit(page, digit);
  await expect(cell(page, target).locator(".value")).toHaveText(String(digit));
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 1/3");
});

test("with mistakes off, an answer can be changed, and tapping the digit it shows clears it", async ({ page }) => {
  const target = at(OPEN, 0);
  const value = cell(page, target).locator(".value");
  await open(page, { game: savedGame({ mistakesOn: false }) });
  await enter(page, target, 4);
  await expect(value).toHaveText("4");
  await tapDigit(page, 6);
  await expect(value).toHaveText("6");
  await tapDigit(page, 6);
  await expect(value).toHaveText("");
  await tapTool(page, TOOL.undo);
  await expect(value).toHaveText("6");
  await tapTool(page, TOOL.undo);
  await expect(value).toHaveText("4");
});

test("a note into an answered cell is refused, whatever the answer", async ({ page }) => {
  const correct = at(OPEN, 0);
  const mistaken = at(OPEN, 9);
  await open(page, { game: savedGame() });
  await enter(page, correct, right(FIRST.solution, correct));
  await enter(page, mistaken, wrong(FIRST.solution, mistaken));
  await tapTool(page, TOOL.notes);
  const before = await grid(page);
  for (const index of [correct, mistaken]) {
    await pencil(page, index, [1, 2, 3]);
    expect(await notesIn(page, index)).toBe("");
  }
  expect(await grid(page)).toBe(before);
});

test("a given takes no answer, no note and no erase, and leaves nothing to undo", async ({ page }) => {
  const given = [...FIRST.givens].findIndex((digit) => digit !== "0");
  await open(page, { game: savedGame() });
  await enter(page, given, wrong(FIRST.solution, given));
  await enter(page, given, right(FIRST.solution, given));
  await tapTool(page, TOOL.erase);
  await tapTool(page, TOOL.notes);
  await pencil(page, given, [1, 2]);
  await tapTool(page, TOOL.erase);
  expect(await grid(page)).toBe(FIRST.givens);
  expect(await notesIn(page, given)).toBe("");
  expect((await state(page)).undo).toEqual([]);
  await expect(page.locator(".mistakes")).toHaveText("Mistakes 0/3");
});

interface CellLook {
  readonly holds: "answer" | "empty";
  /** Class and computed style, the pseudo-elements included. */
  readonly look: string;
  readonly notes: readonly string[];
}

function cellLooks(page: Page): Promise<CellLook[]> {
  return page.locator(".cell").evaluateAll((cells) =>
    cells.map((one) => {
      const styles = [undefined, "::before", "::after"].map((pseudo) => {
        const s = getComputedStyle(one, pseudo);
        return [s.color, s.backgroundColor, s.boxShadow, s.fontWeight, s.fontSize, s.outline, s.opacity, s.content];
      });
      const notes = [...one.querySelectorAll(".notes span")].map((note) => {
        const s = getComputedStyle(note);
        return [note.className, s.color, s.backgroundColor, s.fontWeight, s.fontSize, s.opacity].join();
      });
      const holds = one.querySelector(".value")?.textContent ? "answer" : "empty";
      return { holds, look: [one.className, styles].join(), notes };
    }),
  );
}

/**
 * Every cell's look but the selected one's, filed under the only things it may
 * depend on: what kind of digit it holds and whether it shares a house with
 * the selected cell. More than one look under a reason is a highlight.
 */
async function looksByReason(page: Page, selected: number): Promise<ReadonlyMap<string, ReadonlySet<string>>> {
  const found = new Map<string, Set<string>>();
  const file = (reason: string, look: string): void => {
    found.set(reason, (found.get(reason) ?? new Set()).add(look));
  };
  for (const [index, { holds, look, notes }] of (await cellLooks(page)).entries()) {
    if (index === selected) {
      continue;
    }
    const house = peerOf(selected, index) ? "in its houses" : "elsewhere";
    file(`${FIRST.givens[index] === "0" ? holds : "given"} ${house}`, look);
    for (const note of notes) {
      file(`note ${house}`, note);
    }
  }
  return found;
}

for (const [when, filled] of [
  ["at the start", 0],
  ["half way", 28],
  ["near the end", OPEN.length - 6],
] as const) {
  test(`${when}, selecting a digit marks no other cell or note that holds it`, async ({ page }) => {
    const left = OPEN.slice(filled);
    const notes = Array.from({ length: 81 }, (_, index) => (left.includes(index) ? 0b1_0111_0101 : 0));
    await open(page, { game: savedGame({ answers: answersExcept(FIRST, left), notes }) });
    const givenCell = [...FIRST.givens].findIndex((digit) => digit !== "0");
    const toSelect = filled === 0 ? [givenCell, at(left, 0)] : [givenCell, at(OPEN, filled - 1), at(left, 0)];
    for (const index of toSelect) {
      await tapCell(page, index);
      await expect(cell(page, index)).toHaveClass(/selected/);
      const looks = await looksByReason(page, index);
      expect(looks.size).toBeGreaterThanOrEqual(6);
      for (const [reason, different] of looks) {
        expect(different.size, `${reason}, with cell ${index} selected`).toBe(1);
      }
    }
  });
}

test("finishing a row, a column and a box shows nothing and sets nothing moving", async ({ page }) => {
  // One cell short of three finished houses at once, and of nothing else.
  const target = at(OPEN, 0);
  const left = OPEN.filter((index) => index === target || !peerOf(target, index));
  await open(page, { game: savedGame({ answers: answersExcept(FIRST, left) }) });
  await tapCell(page, target);
  await tapDigit(page, right(FIRST.solution, target));
  await expect(cell(page, target)).toHaveClass(/answer/);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.locator(".screen")).toHaveCount(0);
  for (const [reason, different] of await looksByReason(page, target)) {
    expect(different.size, reason).toBe(1);
  }
});
