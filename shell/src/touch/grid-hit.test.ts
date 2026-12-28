import { describe, expect, it } from "vitest";
import { cellIndexAt, isInside, keyIndexAt, type Box } from "./grid-hit";

/** A 386 pt board 8 pt in from the left of a 402 pt screen, as on the target phone. */
const board: Box = { left: 8, top: 120, width: 386, height: 386 };
const row: Box = { left: 8, top: 600, width: 386, height: 64 };

describe("cellIndexAt", () => {
  it("maps the corners to the corner cells", () => {
    expect(cellIndexAt(8, 120, board)).toBe(0);
    expect(cellIndexAt(393.9, 120, board)).toBe(8);
    expect(cellIndexAt(8, 505.9, board)).toBe(72);
    expect(cellIndexAt(393.9, 505.9, board)).toBe(80);
  });

  it("maps a point in the middle of a cell to that cell", () => {
    const cell = 386 / 9;
    expect(cellIndexAt(8 + cell * 4.5, 120 + cell * 2.5, board)).toBe(2 * 9 + 4);
  });

  it("gives every point to exactly one cell: boundaries belong to the cell after", () => {
    const cell = 386 / 9;
    expect(cellIndexAt(8 + cell - 0.01, 120, board)).toBe(0);
    expect(cellIndexAt(8 + cell + 0.01, 120, board)).toBe(1);
  });

  it("clamps a point past the edge to the nearest cell, so there is no dead gap", () => {
    expect(cellIndexAt(0, 0, board)).toBe(0);
    expect(cellIndexAt(402, 900, board)).toBe(80);
    expect(cellIndexAt(394, 506, board)).toBe(80);
  });

  it("covers all 81 cells and nothing else across the whole board", () => {
    const seen = new Set<number>();
    for (let y = board.top; y < board.top + board.height; y += 2) {
      for (let x = board.left; x < board.left + board.width; x += 2) {
        seen.add(cellIndexAt(x, y, board));
      }
    }
    expect([...seen].toSorted((a, b) => a - b)).toEqual(Array.from({ length: 81 }, (_, index) => index));
  });
});

describe("keyIndexAt", () => {
  it("splits a row into equal keys", () => {
    const key = 386 / 9;
    expect(keyIndexAt(8, row, 9)).toBe(0);
    expect(keyIndexAt(8 + key * 8.5, row, 9)).toBe(8);
    expect(keyIndexAt(8 + 386 / 4 + 1, row, 4)).toBe(1);
  });

  it("clamps past either end", () => {
    expect(keyIndexAt(-50, row, 9)).toBe(0);
    expect(keyIndexAt(900, row, 9)).toBe(8);
  });
});

describe("isInside", () => {
  it("includes the top and left edges and excludes the bottom and right", () => {
    expect(isInside(8, 600, row)).toBe(true);
    expect(isInside(394, 600, row)).toBe(false);
    expect(isInside(8, 664, row)).toBe(false);
    expect(isInside(7.9, 620, row)).toBe(false);
  });
});
