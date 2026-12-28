import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_COLOURS } from "./theme";

// Read as a file: Vitest hands an imported stylesheet over empty.
const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");

/** The variables of each block in theme.css that sets any, in order. */
const BLOCKS = [...css.matchAll(/\{([^{}]*--bg:[^{}]*)\}/g)].map(
  ([, body]) => new Map([...(body ?? "").matchAll(/--([\w-]+):\s*(#\w{6})/g)].map((found) => [found[1], found[2]])),
);
const [dark, lightFromPhone, light] = BLOCKS;

/** WCAG 2 contrast ratio. */
function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

/** Front, backgrounds, and the least ratio. 4.5 for small text, 3 for large text and lines. */
const PAIRS: readonly (readonly [string, readonly string[], number])[] = [
  ["given", ["cell", "house", "selected"], 4.5],
  ["answer", ["cell", "house", "selected", "bg", "pressed"], 4.5],
  ["note", ["cell", "house", "selected", "bg", "pressed"], 4.5],
  // The ring and the candidates of a cited cell.
  ["hint", ["cell", "house", "selected"], 4.5],
  ["wrong", ["cell", "house", "selected"], 3],
  ["ink", ["bg", "pressed"], 4.5],
  ["ink-soft", ["bg", "pressed"], 4.5],
  // Text on the filled buttons, and on the Notes key while notes are on.
  ["bg", ["line", "ring-notes"], 4.5],
  ["unavailable", ["bg"], 3],
  ["line", ["bg", "cell", "house"], 3],
  ["line-thin", ["cell"], 3],
  ["ring", ["cell", "house", "selected"], 3],
  ["ring-notes", ["cell", "house", "selected"], 3],
];

describe("theme.css", () => {
  it("has one dark block and the same light block twice", () => {
    expect(BLOCKS).toHaveLength(3);
    expect(light).toEqual(lightFromPhone);
    expect([...(light?.keys() ?? [])]).toEqual([...(dark?.keys() ?? [])]);
  });

  it("agrees with the colours given to the browser", () => {
    expect({ dark: dark?.get("bg"), light: light?.get("bg") }).toEqual(THEME_COLOURS);
  });

  it.each([
    ["dark", dark],
    ["light", light],
  ])("%s: every colour can be read on what it is drawn on", (_name, block) => {
    const colour = (name: string): string => block?.get(name) ?? "missing";
    const low = PAIRS.flatMap(([front, backs, least]) =>
      backs.map((back) => ({ pair: `${front} on ${back}`, ratio: contrast(colour(front), colour(back)), least })),
    ).filter(({ ratio, least }) => !(ratio >= least));
    expect(low).toEqual([]);
  });
});
