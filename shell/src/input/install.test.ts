// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { Action } from "../generated/Action";
import type { State } from "../generated/State";
import { createView, type View } from "../render/view";
import { installInput } from "./install";

type Kind = "pointerdown" | "pointermove" | "pointerup";

/** The board is 360 square at the top, with the tools and the digits as 60-high rows under it. */
class Rig {
  readonly sent: Action[] = [];
  readonly view: View;

  constructor(commitOn: "down" | "up" = "up") {
    document.body.innerHTML = '<div id="app"></div>';
    this.view = createView(document.body.firstElementChild as HTMLElement);
    const { board, tools, digits } = this.view;
    board.getBoundingClientRect = () => new DOMRect(0, 0, 360, 360);
    tools.getBoundingClientRect = () => new DOMRect(0, 360, 360, 60);
    digits.getBoundingClientRect = () => new DOMRect(0, 420, 360, 60);
    installInput({
      view: this.view,
      state: () => ({ notesMode: false }) as State,
      dispatch: (action) => this.sent.push(action),
      options: () => ({ commitOn }),
      onPress: () => undefined,
    });
  }

  /** A finger on cell `cell` of the board, by its number. */
  cell(kind: Kind, finger: number, cell: number): void {
    const x = (cell % 9) * 40 + 20;
    const y = Math.floor(cell / 9) * 40 + 20;
    this.fire(this.view.board, kind, finger, { x, y });
  }

  /** A finger on a digit key, or off the row when `off` is set. */
  digit(kind: Kind, finger: number, digit: number, off = false): void {
    this.fire(this.view.digits, kind, finger, { x: (digit - 1) * 40 + 20, y: off ? 700 : 450 });
  }

  private fire(surface: HTMLElement, kind: Kind, finger: number, at: { x: number; y: number }): void {
    surface.dispatchEvent(
      new PointerEvent(kind, {
        bubbles: true,
        pointerId: finger,
        // As a phone reports it: only the first finger down is primary.
        isPrimary: finger === 1,
        pointerType: "touch",
        clientX: at.x,
        clientY: at.y,
      }),
    );
  }
}

const select = (cell: number): Action => ({ type: "selectCell", cell });
const enter = (digit: number): Action => ({ type: "enter", digit, kind: "answer" });

describe("two thumbs", () => {
  it("takes a digit tapped while the other thumb rests on the board", () => {
    const rig = new Rig();
    rig.cell("pointerdown", 1, 0);
    rig.digit("pointerdown", 2, 5);
    rig.digit("pointerup", 2, 5);
    rig.cell("pointerup", 1, 0);
    expect(rig.sent).toEqual([select(0), enter(5)]);
  });

  it("enters a held digit before the next cell is selected, and loses neither", () => {
    const rig = new Rig();
    rig.cell("pointerdown", 1, 0);
    rig.cell("pointerup", 1, 0);
    rig.digit("pointerdown", 1, 5);
    rig.cell("pointerdown", 2, 40);
    rig.digit("pointerup", 1, 5);
    rig.cell("pointerup", 2, 40);
    rig.digit("pointerdown", 1, 7);
    rig.digit("pointerup", 1, 7);
    expect(rig.sent).toEqual([select(0), enter(5), select(40), enter(7)]);
  });

  it("enters a held digit once, when the next digit lands", () => {
    const rig = new Rig();
    rig.digit("pointerdown", 1, 5);
    rig.digit("pointerdown", 2, 7);
    rig.digit("pointerup", 1, 5);
    rig.digit("pointerup", 2, 7);
    expect(rig.sent).toEqual([enter(5), enter(7)]);
  });

  it("does not enter a held digit the finger had already slid off", () => {
    const rig = new Rig();
    rig.digit("pointerdown", 1, 5);
    rig.digit("pointermove", 1, 5, true);
    rig.cell("pointerdown", 2, 40);
    rig.digit("pointerup", 1, 5, true);
    expect(rig.sent).toEqual([select(40)]);
  });

  it("treats a second finger on a key already held as the same press", () => {
    const rig = new Rig();
    rig.digit("pointerdown", 1, 5);
    rig.digit("pointerdown", 2, 5);
    rig.digit("pointerup", 2, 5);
    rig.digit("pointerup", 1, 5);
    expect(rig.sent).toEqual([enter(5)]);
  });

  it("enters each digit once when keys act at finger-down", () => {
    const rig = new Rig("down");
    rig.digit("pointerdown", 1, 5);
    rig.cell("pointerdown", 2, 40);
    rig.digit("pointerup", 1, 5);
    rig.cell("pointerup", 2, 40);
    expect(rig.sent).toEqual([enter(5), select(40)]);
  });
});
