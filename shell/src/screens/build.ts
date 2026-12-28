/** Turns a screen's data into elements. It decides nothing about what is on it. */

import { element } from "../render/element";
import type { ScreenHandlers } from "./contract";
import { installPress } from "./press";
import type { Button, Item, Screen } from "./screen";

export function buildScreen(screen: Screen, parent: HTMLElement, handlers: ScreenHandlers): HTMLElement {
  const section = element("section", `screen screen-${screen.place}`, parent);
  section.dataset["screen"] = screen.id;
  section.setAttribute("aria-label", screen.title);
  const head = element("header", "screen-head", section);
  element("h1", "screen-title", head).textContent = screen.title;
  if (screen.corner !== null) {
    addButton(head, "corner", screen.corner, handlers);
  }
  for (const item of screen.items) {
    addItem(section, item, handlers);
  }
  return section;
}

function addItem(parent: HTMLElement, item: Item, handlers: ScreenHandlers): void {
  switch (item.kind) {
    case "text":
    case "small":
      element("p", `screen-${item.kind}`, parent).textContent = item.text;
      break;
    case "button":
      addButton(parent, item.main ? "control main" : "control", item.button, handlers);
      break;
    case "row":
      addRow(parent, item, handlers);
      break;
    case "choice":
      addChoice(parent, item, handlers);
      break;
    case "table":
      addTable(parent, item);
      break;
  }
}

function addButton(
  parent: HTMLElement,
  className: string,
  button: Button,
  handlers: ScreenHandlers,
): HTMLElement {
  const control = element("button", className, parent);
  control.setAttribute("type", "button");
  control.textContent = button.label;
  installPress(control, () => {
    handlers.request(button.request);
  });
  return control;
}

type Row = Extract<Item, { kind: "row" }>;

function addRow(parent: HTMLElement, item: Row, handlers: ScreenHandlers): void {
  const row = element("div", "button-row", parent);
  for (const button of item.buttons) {
    if (button === null) {
      element("span", "", row);
    } else {
      addButton(row, "control", button, handlers);
    }
  }
}

type Choice = Extract<Item, { kind: "choice" }>;

function addChoice(parent: HTMLElement, choice: Choice, handlers: ScreenHandlers): void {
  const row = element("div", "choice", parent);
  element("span", "choice-label", row).textContent = choice.label;
  const options = element("div", "choice-options", row);
  for (const option of choice.options) {
    const control = addButton(options, "option", option, handlers);
    control.setAttribute("aria-pressed", String(option.chosen));
  }
}

type Table = Extract<Item, { kind: "table" }>;

function addTable(parent: HTMLElement, table: Table): void {
  const body = element("tbody", "", element("table", "screen-table", parent));
  table.rows.forEach((cells, index) => {
    const row = element("tr", "", body);
    for (const cell of cells) {
      element(table.headed && index === 0 ? "th" : "td", "", row).textContent = cell;
    }
  });
}
