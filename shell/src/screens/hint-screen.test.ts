// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { hintState, midGame, sampleInput, SAMPLES } from "../dev/samples";
import type { State } from "../generated/State";
import type { Step } from "../generated/Step";
import { createHintPosition } from "../hints/steps";
import { cellName, OUTCOMES } from "../hints/words";
import { createView, type View } from "../render/view";
import { createScreens } from "./screens";

let view: View;
let state: State;
let show: (next: State) => void;

/** Wired as `main.ts` is to wire it, with the reducer's one part played by hand. */
beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  view = createView(document.getElementById("app") ?? document.body);
  const position = createHintPosition();
  const screens = createScreens(view, {
    request(request) {
      if (request.type === "hintStep") {
        position.moveTo(request.step);
        show(state);
      } else if (request.type === "dismissHint") {
        show({ ...state, hint: null });
      }
    },
  });
  show = (next) => {
    state = next;
    const hintStep = position.at(state);
    view.render(state, hintStep);
    screens.render(sampleInput(state, null, { hintStep }));
  };
});

function button(label: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(".screen button")].find((one) => one.textContent === label);
}

function tap(label: string): void {
  const control = button(label);
  if (control === undefined) {
    throw new Error(`no ${label} button`);
  }
  control.getBoundingClientRect = () => new DOMRect(0, 0, 100, 50);
  for (const type of ["pointerdown", "pointerup"]) {
    control.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, clientX: 50, clientY: 20 }),
    );
  }
}

function words(): string {
  return document.querySelector(".screen")?.textContent ?? "";
}

/** The cells drawn as cited, each with the candidates shown in it. */
function ringed(): [number, string][] {
  return [...view.board.children].flatMap((cell, index): [number, string][] =>
    cell.classList.contains("cited") ? [[index, cell.textContent]] : [],
  );
}

function cited(step: Step | undefined): [number, string][] {
  return (step?.pattern ?? [])
    .map(({ cell, candidates }): [number, string] => [
      cell,
      [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => (candidates >> (digit - 1)) & 1).join(""),
    ])
    .toSorted(([a], [b]) => a - b);
}

function stepsOf({ hint }: State): readonly Step[] {
  return hint?.kind === "chain" ? hint.steps : [];
}

describe("a chain of nine steps", () => {
  it("shows each step once, in order, ringing the cells it cites and no others", () => {
    const nine = hintState("nineSteps");
    const steps = stepsOf(nine);
    show(nine);
    const seen: string[] = [];
    for (const [index, step] of steps.entries()) {
      expect(document.querySelector(".screen-title")?.textContent).toBe(`Step ${index + 1} of 9`);
      expect(ringed()).toEqual(cited(step));
      seen.push(document.querySelector(".screen-text")?.textContent ?? "");
      if (index < 8) {
        tap("Next");
      }
    }
    expect(button("Next")).toBeUndefined();
    expect(new Set(seen).size).toBe(9);
    const placed = steps.at(-1)?.places;
    const answer = `So ${placed?.digit} goes in ${cellName(placed?.cell ?? -1)}.`;
    expect(seen.map((sentence) => sentence.includes(answer))).toEqual([...Array(8).fill(false), true]);
  });

  it("goes back too, and has nothing before the first step", () => {
    show(hintState("nineSteps"));
    expect(button("Back")).toBeUndefined();
    const first = [words(), ringed()];
    tap("Next");
    tap("Back");
    expect([words(), ringed()]).toEqual(first);
  });

  it("stays at its step while she selects a cell", () => {
    show(hintState("nineSteps"));
    tap("Next");
    show(structuredClone({ ...state, selected: 40 }));
    expect(words()).toContain("Step 2 of 9");
  });
});

describe("when the hint goes", () => {
  it("dismissing leaves the document exactly as it was before the hint", () => {
    for (const selected of [null, 26]) {
      const hinted = hintState("nineSteps", { selected });
      show({ ...hinted, hint: null });
      const before = document.documentElement.outerHTML;
      show(hinted);
      expect(document.documentElement.outerHTML).not.toBe(before);
      tap("Next");
      tap("Close");
      expect(document.documentElement.outerHTML).toBe(before);
    }
  });

  it("a red digit under a ring comes back", () => {
    const hinted = hintState("hiddenSingle");
    const target = stepsOf(hinted)[0]?.places?.cell ?? 0;
    const right = Number(hinted.solution[target]);
    const answers = "0".repeat(target) + String((right % 9) + 1) + "0".repeat(80 - target);
    show({ ...hinted, answers });
    expect(view.board.children[target]?.className).toBe("cell cited");
    show({ ...state, hint: null });
    expect(view.board.children[target]?.className).toBe("cell wrong");
  });
});

it("a single step is one page with only a way out", () => {
  show(hintState("hiddenSingle"));
  expect(document.querySelector(".screen-title")?.textContent).toBe("Hint");
  expect([...document.querySelectorAll(".screen button")].map((one) => one.textContent)).toEqual(["Close"]);
});

it.each(["stuck", "solved", "boardWrong"] as const)("%s has words and rings nothing", (kind) => {
  show(midGame({ hint: { kind } }));
  expect(words()).toBe(`Hint${OUTCOMES[kind]}Close`);
  expect(ringed()).toEqual([]);
});

it("a pause hides the hint with the grid, and resuming brings it back where it was", () => {
  show(hintState("nineSteps"));
  tap("Next");
  const before = [words(), ringed()];
  show({ ...state, phase: "paused" });
  expect(document.querySelector('[data-screen="hint"]')).toBeNull();
  expect(ringed()).toEqual([]);
  show({ ...state, phase: "playing" });
  expect([words(), ringed()]).toEqual(before);
});

it("with no hint up, nothing of the hint display is on the page", () => {
  for (const input of Object.values(SAMPLES).filter(({ state: { hint } }) => hint === null)) {
    show(input.state);
    expect(ringed()).toEqual([]);
    expect(document.querySelector('[data-screen="hint"], .screen-spare')).toBeNull();
  }
});
