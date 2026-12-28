/**
 * What changes her records: a puzzle started and a game won. Each function
 * hands back the same object when nothing changed, so nothing is written.
 *
 * A level is plain text here because that is what the game state holds.
 */

import type { State } from "../generated/State";
import { EMPTY_LEVEL_RECORD, type LevelRecord, type Records } from "../model";

export function recordStarted(records: Records, level: string, puzzleId: string): Records {
  const record = levelRecord(records, level);
  return record.played.includes(puzzleId)
    ? records
    : withLevel(records, level, { ...record, played: [...record.played, puzzleId] });
}

export function recordWon(records: Records, level: string, playedMs: number): Records {
  const record = levelRecord(records, level);
  return withLevel(records, level, {
    ...record,
    finished: record.finished + 1,
    bestMs: record.bestMs === null ? playedMs : Math.min(record.bestMs, playedMs),
  });
}

/**
 * The records after one command took the game from `before` to `after`. Any
 * game on the board counts as started, so an entry that was once missed is
 * made good. Only the step into `won` is a win, never a won game reopened.
 */
export function recordsAfter(records: Records, before: State, after: State): Records {
  if (after.phase === "none") {
    return records;
  }
  const started = recordStarted(records, after.level, after.puzzleId);
  return after.phase === "won" && before.phase !== "won"
    ? recordWon(started, after.level, after.elapsedMs)
    : started;
}

function levelRecord(records: Records, level: string): LevelRecord {
  const levels: Readonly<Record<string, LevelRecord | undefined>> = records.levels;
  return levels[level] ?? EMPTY_LEVEL_RECORD;
}

function withLevel(records: Records, level: string, record: LevelRecord): Records {
  return { ...records, levels: { ...records.levels, [level]: record } };
}
