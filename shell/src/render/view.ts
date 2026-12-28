/**
 * The screen: ordinary elements, built once, then `render(state)` (D12).
 * Only cells whose appearance changed are touched, so a tap repaints one or
 * two dozen elements and the layout never shifts (design.md §6 rule 9).
 */

import type { State } from "../generated/State";
import { citedCells } from "../hints/steps";
import { levelName, mistakesCount, WORDS } from "../screens/words";
import { EMPTY_PAINT, paintOf, signature, type CellPaint } from "./cell-paint";
import { element } from "./element";
import { addIcon } from "./icons";
import { toolKeys, type ToolKey } from "./tool-keys";

export const TOOLS = [WORDS.undo, WORDS.erase, WORDS.notes, WORDS.hint] as const;

export interface View {
  readonly app: HTMLElement;
  readonly board: HTMLElement;
  readonly tools: HTMLElement;
  readonly digits: HTMLElement;
  readonly level: HTMLElement;
  readonly clock: HTMLElement;
  /** The two buttons in the status band. `createScreens` gives them their actions. */
  readonly pause: HTMLElement;
  readonly menu: HTMLElement;
  /** `hintStep` is which step of the hint on show is drawn on the board, from 0. */
  render(state: State, hintStep?: number): void;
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
  const { level, mistakes, clock, pause, menu } = buildStatus(app);
  const board = element("div", "board surface", app);
  const cells = Array.from({ length: 81 }, () => buildCell(board));
  const tools = element("div", "tools surface", app);
  const toolElements = TOOLS.map((label) => buildTool(tools, label));
  const digits = element("div", "digits surface", app);
  for (const digit of "123456789") {
    element("div", "key", digits).textContent = digit;
  }

  const render = (state: State, hintStep = 0): void => {
    app.dataset["notesMode"] = String(state.notesMode);
    app.dataset["phase"] = state.phase;
    level.textContent = levelName(state.level);
    mistakes.textContent = state.mistakesOn
      ? `${WORDS.mistakes} ${mistakesCount(state.mistakes)}`
      : "";
    // Paused, the digits are taken off the page, not only covered (D37).
    const hidden = state.phase === "paused";
    const cited = citedCells(state.hint, hintStep);
    cells.forEach((elements, index) => {
      renderCell(elements, hidden ? EMPTY_PAINT : paintOf(state, index, cited.get(index)));
    });
    toolKeys(state).forEach((key, index) => {
      renderTool(toolElements[index], key);
    });
  };

  const setPressed = (surface: "tools" | "digits", index: number, pressed: boolean): void => {
    (surface === "tools" ? tools : digits).children[index]?.classList.toggle("pressed", pressed);
  };

  return { app, board, tools, digits, level, clock, pause, menu, render, setPressed };
}

function buildStatus(app: HTMLElement) {
  const status = element("header", "status", app);
  const level = element("div", "level", status);
  const mistakes = element("div", "mistakes", status);
  const clock = element("div", "clock", status);
  const pause = buildIconButton(status, "pause", WORDS.pause);
  const menu = buildIconButton(status, "menu", WORDS.menu);
  return { level, mistakes, clock, pause, menu };
}

function buildIconButton(parent: HTMLElement, icon: "pause" | "menu", label: string): HTMLElement {
  const button = element("button", `icon-button ${icon}`, parent);
  button.setAttribute("type", "button");
  button.setAttribute("aria-label", label);
  addIcon(button, icon);
  return button;
}

function buildCell(board: HTMLElement): CellElements {
  const cell = element("div", "cell", board);
  const value = element("span", "value", cell);
  const grid = element("div", "notes", cell);
  // Nine fixed slots, so a note never moves when another is added.
  const notes = Array.from({ length: 9 }, () => element("span", "", grid));
  return { cell, value, notes, shown: "" };
}

interface ToolElements {
  readonly key: HTMLElement;
  readonly detail: HTMLElement;
}

function buildTool(tools: HTMLElement, label: string): ToolElements {
  const key = element("div", "tool", tools);
  element("span", "tool-label", key).textContent = label;
  return { key, detail: element("span", "tool-detail", key) };
}

/** The look is an attribute, so it never disturbs the `pressed` class. */
function renderTool(elements: ToolElements | undefined, key: ToolKey): void {
  if (elements === undefined) {
    return;
  }
  elements.key.dataset["look"] = key.look;
  elements.detail.textContent = key.detail;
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
