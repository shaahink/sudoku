/**
 * The screen: ordinary elements, built once, then `render(state)` (D12).
 * Only cells whose appearance changed are touched, so a tap repaints one or
 * two dozen elements and the layout never shifts (design.md §6 rule 9).
 */

import type { State } from "../generated/State";
import { paintOf, signature, type CellPaint } from "./cell-paint";

export const TOOLS = ["Undo", "Erase", "Notes", "Hint"] as const;

export interface View {
  readonly app: HTMLElement;
  readonly board: HTMLElement;
  readonly tools: HTMLElement;
  readonly digits: HTMLElement;
  readonly level: HTMLElement;
  readonly clock: HTMLElement;
  render(state: State): void;
  /** Shows or clears the press on a key. Called from the touch handler itself. */
  setPressed(surface: "tools" | "digits", index: number, pressed: boolean): void;
}

interface CellElements {
  readonly cell: HTMLElement;
  readonly value: HTMLElement;
  readonly notes: readonly HTMLElement[];
  shown: string;
}

export function createView(root: HTMLElement): View {
  root.replaceChildren();
  const app = element("main", "app", root);
  const status = element("header", "status", app);
  const level = element("div", "level", status);
  const mistakes = element("div", "mistakes", status);
  const clock = element("div", "clock", status);
  element("div", "slack-above", app);
  const board = element("div", "board surface", app);
  const cells = Array.from({ length: 81 }, () => buildCell(board));
  const tools = buildKeys(app, "tools surface", "tool", TOOLS);
  const digits = buildKeys(app, "digits surface", "key", "123456789".split(""));
  element("div", "slack-below", app);

  const render = (state: State): void => {
    app.dataset["notesMode"] = String(state.notesMode);
    app.dataset["phase"] = state.phase;
    level.textContent = state.level;
    mistakes.textContent = state.mistakesOn ? `${state.mistakes}/3` : "";
    cells.forEach((elements, index) => {
      renderCell(elements, paintOf(state, index));
    });
  };

  const setPressed = (surface: "tools" | "digits", index: number, pressed: boolean): void => {
    (surface === "tools" ? tools : digits).children[index]?.classList.toggle("pressed", pressed);
  };

  return { app, board, tools, digits, level, clock, render, setPressed };
}

function element(tag: string, className: string, parent: HTMLElement): HTMLElement {
  const created = document.createElement(tag);
  created.className = className;
  parent.append(created);
  return created;
}

function buildCell(board: HTMLElement): CellElements {
  const cell = element("div", "cell", board);
  const value = element("span", "value", cell);
  const grid = element("div", "notes", cell);
  // Nine fixed slots, so a note never moves when another is added.
  const notes = Array.from({ length: 9 }, () => element("span", "", grid));
  return { cell, value, notes, shown: "" };
}

function buildKeys(
  app: HTMLElement,
  className: string,
  keyClass: string,
  labels: readonly string[],
): HTMLElement {
  const row = element("div", className, app);
  for (const label of labels) {
    element("div", keyClass, row).textContent = label;
  }
  return row;
}

function renderCell(elements: CellElements, paint: CellPaint): void {
  const next = signature(paint);
  if (next === elements.shown) {
    return;
  }
  elements.shown = next;
  elements.cell.className = `cell ${paint.kind} ${paint.mark}`.trimEnd();
  elements.value.textContent = paint.digit === 0 ? "" : String(paint.digit);
  elements.notes.forEach((slot, index) => {
    slot.textContent = (paint.notes >> index) & 1 ? String(index + 1) : "";
  });
}
