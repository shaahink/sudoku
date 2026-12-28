// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { midGame, sampleState, SAMPLES, solvedUpTo, withAnswer } from "../dev/samples";
import type { State } from "../generated/State";
import { digitAt, paintOf } from "./cell-paint";
import { createView, type View } from "./view";

let view: View;

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  view = createView(document.getElementById("app") ?? document.body);
});

function mistakes(): string {
  return view.app.querySelector(".mistakes")?.textContent ?? "missing";
}

describe("the status band", () => {
  it("names the level", () => {
    view.render(sampleState({ level: "extreme" }));
    expect(view.level.textContent).toBe("Extreme");
    expect(view.level.className).toBe("level");
  });

  it("shows the mistakes only when they are on", () => {
    view.render(sampleState({ mistakes: 2 }));
    expect(mistakes()).toBe("Mistakes 2/3");
    view.render(sampleState({ mistakes: 2, mistakesOn: false }));
    expect(mistakes()).toBe("");
  });
});

describe("the tool keys", () => {
  it("carry their look, and a press comes and goes without losing it", () => {
    view.render(sampleState({ notesMode: true, hintsOn: false }));
    const looks = [...view.tools.children].map((key) => key.getAttribute("data-look"));
    expect(looks).toEqual(["unavailable", "ready", "on", "absent"]);
    view.setPressed("tools", 2, true);
    view.render(sampleState({ notesMode: false }));
    expect(view.tools.children[2]?.className).toBe("tool pressed");
    view.setPressed("tools", 2, false);
    expect(view.tools.children[2]?.className).toBe("tool");
    expect(view.tools.children[2]?.getAttribute("data-look")).toBe("ready");
  });
});

/** The markup of every cell but one, and of everything the board itself carries. */
function restOfPage(state: State, except: number): string[] {
  view.render(state);
  const cells = [...view.board.children].map((cell) => cell.outerHTML);
  cells[except] = "";
  const frame = [view.app, view.board, view.digits].map((part) =>
    [...part.attributes].map(({ name, value }) => `${name}=${value}`).join(" "),
  );
  return [...cells, ...frame, view.digits.innerHTML];
}

describe("what is never drawn", () => {
  it("nothing else on the page depends on which digit the selected cell holds", () => {
    // Cell 0, with each digit in turn: the givens and her notes hold them all.
    const base = midGame({ selected: 0, mistakesOn: false });
    const pages = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) =>
      restOfPage({ ...base, answers: withAnswer(base.answers, 0, digit) }, 0),
    );
    for (const page of pages) {
      expect(page).toEqual(pages[0]);
    }
  });

  it("a cell with the selected digit looks like any other cell of its kind", () => {
    const state = midGame({ selected: 4 });
    view.render(state);
    const cells = [...view.board.children];
    const outside = cells.filter((_, index) => paintOf(state, index).mark === "");
    const matching = cells.filter(
      (cell, index) => index !== 4 && digitAt(state.givens, index) === 5 && outside.includes(cell),
    );
    expect(matching.length).toBeGreaterThan(0);
    for (const cell of matching) {
      expect(cell.className).toBe("cell given");
    }
    // The only classes a cell can have, and nothing set on a note or in line.
    for (const cell of cells) {
      expect(cell.className).toMatch(/^cell (given|answer|wrong|empty)( selected| peer)?$/);
    }
    expect(view.board.querySelectorAll("[style], .notes span[class]:not([class=''])")).toHaveLength(0);
  });

  it("a digit repeated in a row is not marked while mistakes are off", () => {
    const answers = withAnswer(solvedUpTo(0), 0, 5);
    view.render(sampleState({ answers, mistakesOn: false }));
    expect(view.board.children[0]?.className).toBe("cell answer");
    expect(view.board.children[4]?.className).toBe("cell given");
  });

  it("a finished game adds nothing over the grid", () => {
    const won = SAMPLES["won"]?.state ?? sampleState();
    view.render({ ...won, phase: "playing" });
    const before = view.board.outerHTML;
    view.render(won);
    expect(view.board.outerHTML).toBe(before);
  });
});
