/**
 * One plain line above the board for the few things she has to be told while
 * she plays. Each has a name, so it can be withdrawn; the first given shows.
 */

export interface Notice {
  show(name: string, text: string): void;
  clear(name: string): void;
}

export function createNotice(app: HTMLElement): Notice {
  const line = document.createElement("p");
  line.className = "notice";
  line.hidden = true;
  app.append(line);
  const given = new Map<string, string>();
  const draw = (): void => {
    const [first] = given.values();
    line.hidden = first === undefined;
    line.textContent = first ?? "";
  };
  return {
    show(name, text) {
      if (given.get(name) !== text) {
        given.set(name, text);
        draw();
      }
    },
    clear(name) {
      if (given.delete(name)) {
        draw();
      }
    },
  };
}
