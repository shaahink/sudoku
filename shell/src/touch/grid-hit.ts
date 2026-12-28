/**
 * Where a touch lands, as arithmetic. A surface is tiled edge to edge, so
 * every point on it belongs to exactly one cell or key and there are no dead
 * gaps (D24, design.md §6 rule 4). No DOM here: this is unit-tested.
 */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Cell 0 to 80, row by row, for a point over the board. Clamped to the board. */
export function cellIndexAt(clientX: number, clientY: number, box: Box): number {
  const column = clamp(Math.floor(((clientX - box.left) / box.width) * 9), 0, 8);
  const row = clamp(Math.floor(((clientY - box.top) / box.height) * 9), 0, 8);
  return row * 9 + column;
}

/** Key 0 to count - 1 for a point over a single row of keys. Clamped to the row. */
export function keyIndexAt(clientX: number, box: Box, count: number): number {
  return clamp(Math.floor(((clientX - box.left) / box.width) * count), 0, count - 1);
}

/** Whether a point is on the surface. Used at lift to tell a slide off. */
export function isInside(clientX: number, clientY: number, box: Box): boolean {
  return (
    clientX >= box.left &&
    clientX < box.left + box.width &&
    clientY >= box.top &&
    clientY < box.top + box.height
  );
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}
