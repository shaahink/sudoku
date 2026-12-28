// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { midGame, sampleInput, SAMPLES } from "../dev/samples";
import { createView, type View } from "../render/view";
import { screenOf } from "./choose";
import type { ScreenInput, ScreenRequest } from "./contract";
import type { Button } from "./screen";
import { createScreens, type Screens } from "./screens";

let view: View;
let screens: Screens;
let asked: ScreenRequest[];

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  view = createView(document.getElementById("app") ?? document.body);
  asked = [];
  screens = createScreens(view, { request: (request) => asked.push(request) });
});

function show(input: ScreenInput): void {
  view.render(input.state, input.hintStep);
  screens.render(input);
}

/** A 100 by 50 control at the origin: happy-dom lays nothing out. */
function send(control: Element, type: string, x: number): void {
  control.getBoundingClientRect = () => new DOMRect(0, 0, 100, 50);
  control.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, clientX: x, clientY: 20 }),
  );
}

function tap(control: Element): void {
  send(control, "pointerdown", 50);
  send(control, "pointerup", 50);
  // The browser sends a click after every tap. It must not act a second time.
  control.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
}

function controls(): Element[] {
  return [...document.querySelectorAll(".screen button")];
}

/** What the screen's data says its buttons are, in the order they are drawn. */
function expected(input: ScreenInput): Button[] {
  const screen = screenOf(input);
  const items = (screen?.items ?? []).flatMap((item): readonly Button[] => {
    if (item.kind === "button") {
      return [item.button];
    }
    if (item.kind === "row") {
      return item.buttons.filter((button) => button !== null);
    }
    return item.kind === "choice" ? item.options : [];
  });
  return [...(screen?.corner ? [screen.corner] : []), ...items];
}

describe.each(Object.entries(SAMPLES))("%s", (_name, input) => {
  it("every control asks for its own thing, exactly once", () => {
    show(input);
    const wanted = expected(input);
    expect(controls().map((control) => control.textContent)).toEqual(wanted.map(({ label }) => label));
    controls().forEach((control, index) => {
      asked = [];
      tap(control);
      expect(asked).toEqual([wanted[index]?.request]);
    });
  });

  it("a press that slides off, or is taken away, asks for nothing", () => {
    show(input);
    for (const control of [...controls(), view.pause, view.menu]) {
      send(control, "pointerdown", 50);
      expect(control.classList.contains("pressed")).toBe(true);
      send(control, "pointermove", 150);
      expect(control.classList.contains("pressed")).toBe(false);
      send(control, "pointerup", 150);
      send(control, "pointerdown", 50);
      send(control, "pointercancel", 50);
      expect(control.classList.contains("pressed")).toBe(false);
    }
    expect(asked).toEqual([]);
  });

  it("the same data again touches nothing", () => {
    show(input);
    const before = view.app.outerHTML;
    const section = document.querySelector(".screen");
    show(structuredClone(input));
    expect(view.app.outerHTML).toBe(before);
    expect(document.querySelector(".screen")).toBe(section);
  });
});

describe("the status band", () => {
  it("has a pause button and a menu button", () => {
    show(sampleInput(midGame()));
    tap(view.pause);
    tap(view.menu);
    expect(asked).toEqual([{ type: "pause" }, { type: "open", overlay: { kind: "menu" } }]);
  });
});

describe("moving between screens", () => {
  it("shows one at a time, and none while she plays", () => {
    show(sampleInput(midGame(), { kind: "menu" }));
    show(sampleInput(midGame(), { kind: "records" }));
    expect(document.querySelectorAll(".screen")).toHaveLength(1);
    expect(document.querySelector(".screen")?.getAttribute("data-screen")).toBe("records");
    show(sampleInput(midGame()));
    expect(document.querySelectorAll(".screen")).toHaveLength(0);
  });

  it("does not redraw a screen when only the game's clock or selection moved", () => {
    show(sampleInput(midGame(), { kind: "menu" }));
    const section = document.querySelector(".screen");
    show(sampleInput(midGame({ elapsedMs: 999_000, selected: 3 }), { kind: "menu" }));
    expect(document.querySelector(".screen")).toBe(section);
  });
});

it("the pause leaves no digit of the grid on the page, and brings them back", () => {
  show(sampleInput(midGame()));
  const board = view.board.innerHTML;
  show(sampleInput(midGame({ phase: "paused" })));
  expect(view.board.textContent).toBe("");
  expect(view.board.querySelectorAll(".given, .answer, .wrong, .selected, .peer")).toHaveLength(0);
  expect(document.querySelector(".screen")?.textContent).toBe("PausedResume");
  show(sampleInput(midGame()));
  expect(view.board.innerHTML).toBe(board);
});
