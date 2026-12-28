import { describe, expect, it } from "vitest";
import { FIXED_PUZZLE } from "./fixed";
import { parseBank } from "./parse";
import { bankLine, SAMPLE } from "./sample-lines";

const [first, second, third] = SAMPLE;
const good = SAMPLE.map(bankLine);

/** The three good lines with one more put in as line 2. */
function withLine2(line: string): string {
  return [good[0], line, good[1], good[2]].join("\n");
}

describe("parseBank", () => {
  it("reads every line, in file order", () => {
    expect(parseBank(good.join("\n"))).toEqual({ puzzles: [first, second, third], problems: [] });
  });

  it("reads the same puzzle the app ships today", () => {
    expect(FIXED_PUZZLE).toMatchObject({ givens: first.givens, solution: first.solution });
  });

  it("takes a final newline and Windows line endings", () => {
    const expected = { puzzles: SAMPLE, problems: [] };
    expect(parseBank(`${good.join("\n")}\n`)).toEqual(expected);
    expect(parseBank(good.join("\r\n"))).toEqual(expected);
    expect(parseBank(`${good.join("\r\n")}\r\n`)).toEqual(expected);
  });

  it("finds nothing, and nothing wrong, in an empty file", () => {
    expect(parseBank("")).toEqual({ puzzles: [], problems: [] });
  });

  const { id, givens, solution } = { ...second, id: "other" };
  it.each([
    ["a blank line", "", /blank/],
    ["a missing solution", `${id} ${givens}`, /expected/],
    ["an extra field", `${id} ${givens} ${solution} 3.0`, /expected/],
    ["two spaces", `${id}  ${givens} ${solution}`, /expected/],
    ["a space at the end", `${id} ${givens} ${solution} `, /expected/],
    ["no id", ` ${givens} ${solution}`, /expected/],
    ["short givens", `${id} ${givens.slice(1)} ${solution}`, /givens: 80 characters/],
    ["long givens", `${id} ${givens}0 ${solution}`, /givens: 82 characters/],
    ["a short solution", `${id} ${givens} ${solution.slice(1)}`, /solution: 80 characters/],
    ["a letter in the givens", `${id} ${givens.replace("0", "x")} ${solution}`, /givens: a char/],
    ["a dot in the givens", `${id} ${givens.replace("0", ".")} ${solution}`, /givens: a char/],
    ["a letter in the solution", `${id} ${givens} ${solution.replace("5", "x")}`, /solution: a char/],
    ["an empty cell in the solution", `${id} ${givens} ${solution.replace("5", "0")}`, /solution: a char/],
    ["another puzzle's solution", `${id} ${givens} ${third.solution}`, /disagrees/],
    ["an id already used", `${first.id} ${givens} ${solution}`, /already used/],
  ])("rejects %s by its line number and keeps the rest", (_, line, reason) => {
    const bank = parseBank(withLine2(line));
    expect(bank.problems).toEqual([{ line: 2, reason: expect.stringMatching(reason) }]);
    expect(bank.puzzles).toEqual(SAMPLE);
  });

  it("names the cell where the solution disagrees", () => {
    const wrong = `7${solution.slice(1)}`;
    expect(parseBank(`${id} ${givens} ${wrong}`).problems).toEqual([
      { line: 1, reason: "the solution disagrees with the given in cell 1" },
    ]);
  });
});
