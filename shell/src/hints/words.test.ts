import { describe, expect, it } from "vitest";
import { hintState, type HintName } from "../dev/samples";
import type { Step } from "../generated/Step";
import { cellName, explain, houseName, OUTCOMES, restsOn, stepTitle } from "./words";

function stepsOf(name: HintName): readonly Step[] {
  const { hint } = hintState(name);
  return hint?.kind === "chain" ? hint.steps : [];
}

/** The first step of each sample: a real one from the engine. */
const SENTENCES = {
  hiddenSingle: 
    "The ringed cell is the only place left for 4 in row 7. So 4 goes in row 7, column 1.",
  nakedSingle: 
    "The ringed cell can only hold 7, because every other digit is already in its row, column or box. So 7 goes in row 3, column 4.",
  pointing: 
    "The ringed cells are the only places left for 6 in the top middle box, and they lie in row 2. So no other cell in row 2 can hold 6.",
  claiming: 
    "The ringed cells are the only places left for 5 in row 7, and they lie in the bottom middle box. So no other cell in that box can hold 5.",
  nakedPair: 
    "The two ringed cells can only hold 2 or 7. Between them they use up both, so no other cell in column 1 can hold 2 or 7.",
  hiddenPair: 
    "The two ringed cells are the only places left for 8 and 9 in the top left box. So they must hold 8 and 9, and no other digit.",
} as const;

describe("explain", () => {
  it.each(Object.entries(SENTENCES))("%s", (name, sentence) => {
    const step = stepsOf(name as HintName)[0];
    expect(step?.technique).toBe(name);
    expect(step && explain(step)).toBe(sentence);
  });

  it("says when a single rests on more than the digits on the board", () => {
    const step = stepsOf("pointing")[1];
    expect(step?.technique).toBe("nakedSingle");
    expect(step && explain(step)).toBe("With what the earlier steps ruled out, the ringed cell can only hold 4. So 4 goes in row 2, column 9.");
  });
});

describe("every sentence", () => {
  const steps = (Object.keys(SENTENCES) as HintName[]).concat("nineSteps").flatMap(stepsOf);
  const sentences = [...steps.flatMap((step) => [explain(step), restsOn(step)]), ...Object.values(OUTCOMES)].filter(
    (sentence) => sentence !== "",
  );

  it("is plain: no cell code, no exclamation mark, no praise, no missing word", () => {
    expect(sentences.length).toBeGreaterThan(20);
    for (const sentence of sentences) {
      expect(sentence).not.toMatch(/[A-Za-z]\d|\d[A-Za-z]/);
      expect(sentence).not.toMatch(/!|great|well done|good|undefined|NaN| {2}/i);
      expect(sentence).toMatch(/^[A-Z0-9].*\.$/);
    }
  });
});

describe("the names of places", () => {
  it("counts rows and columns from one", () => {
    expect(cellName(0)).toBe("row 1, column 1");
    expect(cellName(80)).toBe("row 9, column 9");
    expect(cellName(28)).toBe("row 4, column 2");
    expect(houseName({ row: 3 })).toBe("row 4");
    expect(houseName({ column: 8 })).toBe("column 9");
  });

  it("names each box by where it is", () => {
    const names = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((box) => houseName({ box }));
    expect(names).toEqual([
      "the top left box",
      "the top middle box",
      "the top right box",
      "the middle left box",
      "the centre box",
      "the middle right box",
      "the bottom left box",
      "the bottom middle box",
      "the bottom right box",
    ]);
  });
});

it("says where a step stands and what it rests on", () => {
  const nine = stepsOf("nineSteps");
  expect(stepTitle(1, 9)).toBe("Step 2 of 9");
  expect(nine.slice(0, 4).map(restsOn)).toEqual([
    "",
    "",
    "This follows from steps 1 and 2.",
    "This follows from step 3.",
  ]);
});
