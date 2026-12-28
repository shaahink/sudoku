/**
 * One of the shell's own keys, held in memory and written when it changes.
 * What is stored is never replaced when it came from a newer build or could
 * not be read.
 */

import type { GuardedStorage } from "./guarded-storage";
import type { Parsed } from "./json";

export interface KeptValue<T> {
  current(): T;
  /**
   * Takes effect in memory whatever storage says. False when it is not
   * stored; the next call tries again. The same value costs no write.
   */
  update(next: T): boolean;
}

export interface KeptKey<T> {
  readonly key: string;
  readonly fallback: T;
  parse(text: string): Parsed<T>;
  /** Where the old text goes when part of it could not be used. */
  readonly corruptKey?: string;
}

export function openKept<T>(storage: GuardedStorage, spec: KeptKey<T>): KeptValue<T> {
  const opened = open(storage, spec);
  let value = opened.value;
  let stored = true;

  return {
    current: () => value,
    update(next) {
      if (next === value && stored) {
        return true;
      }
      value = next;
      if (opened.blocked === null) {
        stored = storage.write(spec.key, JSON.stringify(next));
      } else {
        stored = false;
        storage.note("write", spec.key, opened.blocked);
      }
      return stored;
    },
  };
}

interface Opened<T> {
  readonly value: T;
  readonly blocked: string | null;
}

function open<T>(storage: GuardedStorage, spec: KeptKey<T>): Opened<T> {
  const read = storage.read(spec.key);
  if (!read.ok) {
    return { value: spec.fallback, blocked: "what is stored could not be read" };
  }
  if (read.text === null) {
    return { value: spec.fallback, blocked: null };
  }
  const { value, condition } = spec.parse(read.text);
  if (condition === "damaged" && spec.corruptKey !== undefined) {
    storage.write(spec.corruptKey, read.text);
  }
  return { value, blocked: condition === "newer" ? "what is stored is from a newer version" : null };
}
