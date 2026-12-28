/** Reading stored JSON without trusting any of it. */

export type Fields = Readonly<Record<string, unknown>>;

/** `newer`: written by a later build, so it is neither read nor written over. */
export type Condition = "sound" | "damaged" | "newer";

export interface Parsed<T> {
  readonly value: T;
  readonly condition: Condition;
}

export function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The object in the text, or null when it is not JSON or not an object. */
export function parseFields(text: string): Fields | null {
  try {
    const value: unknown = JSON.parse(text);
    return isFields(value) ? value : null;
  } catch {
    return null;
  }
}

export function isNewer(fields: Fields, known: number): boolean {
  return typeof fields["v"] === "number" && fields["v"] > known;
}
