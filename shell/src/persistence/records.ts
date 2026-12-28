/** Her records, under `sudoku.records`: reading and writing them. */

import { EMPTY_LEVEL_RECORD, EMPTY_RECORDS, type LevelRecord, type Records } from "../model";
import type { GuardedStorage } from "./guarded-storage";
import { isFields, isNewer, parseFields, type Parsed } from "./json";
import { openKept, type KeptValue } from "./kept-value";
import { CORRUPT_RECORDS_KEY, RECORDS_KEY } from "./keys";

export function openRecords(storage: GuardedStorage): KeptValue<Records> {
  return openKept(storage, {
    key: RECORDS_KEY,
    fallback: EMPTY_RECORDS,
    parse: parseRecords,
    corruptKey: CORRUPT_RECORDS_KEY,
  });
}

/**
 * Whatever can be used is used, field by field. A level this build does not
 * know is kept, and a known level that is missing starts empty.
 */
export function parseRecords(text: string): Parsed<Records> {
  const fields = parseFields(text);
  if (fields === null) {
    return { value: EMPTY_RECORDS, condition: "damaged" };
  }
  if (isNewer(fields, EMPTY_RECORDS.v)) {
    return { value: EMPTY_RECORDS, condition: "newer" };
  }
  const stored = isFields(fields["levels"]) ? fields["levels"] : null;
  const levels = Object.entries(stored ?? {}).map(
    ([level, value]) => [level, parseLevel(value)] as const,
  );
  const sound =
    fields["v"] === EMPTY_RECORDS.v && stored !== null && levels.every(([, level]) => level.sound);
  const read = Object.fromEntries(levels.map(([level, { record }]) => [level, record]));
  return {
    value: { v: EMPTY_RECORDS.v, levels: { ...EMPTY_RECORDS.levels, ...read } },
    condition: sound ? "sound" : "damaged",
  };
}

interface ParsedLevel {
  readonly record: LevelRecord;
  readonly sound: boolean;
}

function parseLevel(value: unknown): ParsedLevel {
  if (!isFields(value)) {
    return { record: EMPTY_LEVEL_RECORD, sound: false };
  }
  const { played, finished, bestMs } = value;
  const listed: readonly unknown[] = Array.isArray(played) ? played : [];
  const ids = listed.filter((id) => typeof id === "string");
  const record: LevelRecord = {
    played: [...new Set(ids)],
    finished: isAmount(finished) && Number.isInteger(finished) ? finished : 0,
    bestMs: isAmount(bestMs) ? bestMs : null,
  };
  const sound =
    Array.isArray(played) &&
    ids.length === played.length &&
    record.finished === finished &&
    record.bestMs === bestMs;
  return { record, sound };
}

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
