/** The two icons in the status band, drawn here so there is no file to load. */

const SVG = "http://www.w3.org/2000/svg";

const PATHS = {
  pause: "M8 5v14M16 5v14",
  menu: "M4 7h16M4 12h16M4 17h16",
} as const;

export function addIcon(parent: Element, name: keyof typeof PATHS): void {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  parent.append(svg);
}
