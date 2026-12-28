import { describe, expect, it } from "vitest";
import { hintState, sampleState } from "../dev/samples";
import { citedCells, createHintPosition, shownStep } from "./steps";

const nine = hintState("nineSteps");

describe("shownStep", () => {
  it("stays inside the chain", () => {
    expect(shownStep(nine.hint, -1)?.position).toBe(0);
    expect(shownStep(nine.hint, 99)?.position).toBe(8);
  });

  it("is nothing for an outcome that is not a chain", () => {
    expect(shownStep({ kind: "stuck" }, 0)).toBeNull();
    expect(citedCells({ kind: "boardWrong" }, 0).size).toBe(0);
    expect(citedCells(null, 0).size).toBe(0);
  });
});

describe("createHintPosition", () => {
  it("holds its place while the hint is the same, however often the state is parsed", () => {
    const position = createHintPosition();
    expect(position.at(nine)).toBe(0);
    position.moveTo(4);
    expect(position.at(structuredClone({ ...nine, selected: 3 }))).toBe(4);
  });

  it("starts again for another hint, and for the same one asked for afresh", () => {
    const position = createHintPosition();
    position.at(nine);
    position.moveTo(4);
    expect(position.at(hintState("pointing"))).toBe(0);
    position.moveTo(1);
    position.at(sampleState());
    expect(position.at(hintState("pointing"))).toBe(0);
  });
});
