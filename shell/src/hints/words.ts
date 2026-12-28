/**
 * Every sentence a hint can say, in one place, so she can read them all.
 * Each is written whole. Rows are counted from the top and columns from the
 * left, both from one. Plain words: no exclamation marks and no praise.
 */

import type { Hint } from "../generated/Hint";
import type { House } from "../generated/House";
import type { Placement } from "../generated/Placement";
import type { Step } from "../generated/Step";

const BOXES = [
  "the top left box",
  "the top middle box",
  "the top right box",
  "the middle left box",
  "the centre box",
  "the middle right box",
  "the bottom left box",
  "the bottom middle box",
  "the bottom right box",
] as const;

/** The outcomes that are not a chain. None of them uses up a hint. */
export const OUTCOMES: Readonly<Record<Exclude<Hint["kind"], "chain">, string>> = {
  stuck: "The app cannot find a next step it can explain from here. This did not use up a hint.",
  solved: "This puzzle is already solved. This did not use up a hint.",
  boardWrong: "Something on the board is wrong. Put it right, then ask again. This did not use up a hint.",
};

/**
 * One step as words. "The ringed cells" are the step's pattern, which the
 * board rings while the step is on show. The switch has no default and every
 * case returns, so a technique without words does not compile.
 */
export function explain(step: Step): string {
  const digits = digitsOf(step);
  const base = housesOf(step.base);
  const cover = housesOf(step.cover);
  switch (step.technique) {
    case "hiddenSingle":
      return `The ringed cell is the only place left for ${digits} in ${base}. ${goes(step.places)}`;
    case "nakedSingle":
      return step.dependsOn.length === 0
        ? `The ringed cell can only hold ${digits}, because every other digit is already in its row, column or box. ${goes(step.places)}`
        : `With what the earlier steps ruled out, the ringed cell can only hold ${digits}. ${goes(step.places)}`;
    case "pointing":
      return `The ringed cells are the only places left for ${digits} in ${base}, and they lie in ${cover}. So no other cell in ${cover} can hold ${digits}.`;
    case "claiming":
      return `The ringed cells are the only places left for ${digits} in ${base}, and they lie in ${cover}. So no other cell in that box can hold ${digits}.`;
    case "nakedPair":
      return `The two ringed cells can only hold ${either(step)}. Between them they use up both, so no other cell in ${base} can hold ${either(step)}.`;
    case "hiddenPair":
      return `The two ringed cells are the only places left for ${digits} in ${base}. So they must hold ${digits}, and no other digit.`;
  }
}

/** Where a step stands in a chain of more than one. */
export function stepTitle(position: number, count: number): string {
  return `Step ${position + 1} of ${count}`;
}

/** The earlier steps this one rests on, or nothing when it rests on the board alone. */
export function restsOn(step: Step): string {
  const numbers = step.dependsOn.map((index) => index + 1);
  if (numbers.length === 0) {
    return "";
  }
  return numbers.length === 1 ? `This follows from step ${list(numbers, "and")}.` : `This follows from steps ${list(numbers, "and")}.`;
}

function goes(placement: Placement | null): string {
  return placement === null ? "" : `So ${placement.digit} goes in ${cellName(placement.cell)}.`;
}

export function cellName(cell: number): string {
  return `row ${Math.floor(cell / 9) + 1}, column ${(cell % 9) + 1}`;
}

export function houseName(house: House): string {
  if ("row" in house) {
    return `row ${house.row + 1}`;
  }
  return "column" in house ? `column ${house.column + 1}` : (BOXES[house.box] ?? "");
}

function housesOf(houses: readonly House[]): string {
  return houses.map(houseName).join(" and ");
}

function digitsOf(step: Step): string {
  return list(step.digits, "and");
}

function either(step: Step): string {
  return list(step.digits, "or");
}

/** "3", "3 and 7", "3, 5 and 7". */
function list(items: readonly number[], joiner: "and" | "or"): string {
  const last = String(items.at(-1) ?? "");
  return items.length < 2 ? last : `${items.slice(0, -1).join(", ")} ${joiner} ${last}`;
}
