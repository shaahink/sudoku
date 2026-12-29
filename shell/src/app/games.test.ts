import { describe, expect, it } from "vitest";
import { parseBank } from "../bank/parse";
import { bankLine, SAMPLE } from "../bank/sample-lines";
import type { Action } from "../generated/Action";
import type { State } from "../generated/State";
import { DEFAULT_SETTINGS, EMPTY_RECORDS, type Records, type Settings } from "../model";
import { createGames, type GamesDeps } from "./games";

const BANK = parseBank(SAMPLE.map(bankLine).join("\n"));

interface Rig {
  readonly sent: Action[];
  loads: number;
  settings: Settings;
  records: Records;
  state: Partial<State>;
  failing: boolean;
}

function rig(): { rig: Rig; deps: GamesDeps } {
  const held: Rig = {
    sent: [],
    loads: 0,
    settings: DEFAULT_SETTINGS,
    records: EMPTY_RECORDS,
    state: { phase: "none" },
    failing: false,
  };
  const deps: GamesDeps = {
    dispatch: (action) => held.sent.push(action),
    state: () => held.state as State,
    settings: () => held.settings,
    records: () => held.records,
    load: () => {
      held.loads += 1;
      return Promise.resolve(held.failing ? { ok: false, reason: "offline" } : { ok: true, bank: BANK });
    },
    log: () => undefined,
  };
  return { rig: held, deps };
}

function played(ids: readonly string[]): Records {
  return { ...EMPTY_RECORDS, levels: { ...EMPTY_RECORDS.levels, master: { played: ids, finished: 0, bestMs: null } } };
}

describe("starting a game", () => {
  it("gives the first puzzle she has not played, with the modes the settings hold", async () => {
    const { rig: held, deps } = rig();
    held.records = played([SAMPLE[0].id]);
    held.settings = { ...DEFAULT_SETTINGS, mistakesOn: false, hintsOn: true };

    expect(await createGames(deps).start("master")).toBe("started");

    expect(held.sent).toEqual([
      {
        type: "newGame",
        level: "master",
        puzzleId: SAMPLE[1].id,
        givens: SAMPLE[1].givens,
        solution: SAMPLE[1].solution,
        mistakesOn: false,
        repeatsShown: false,
        hintsOn: true,
      },
    ]);
  });

  it("says the level has run out, and starts nothing, when every puzzle is played", async () => {
    const { rig: held, deps } = rig();
    held.records = played(SAMPLE.map((puzzle) => puzzle.id));

    expect(await createGames(deps).start("master")).toBe("runOut");
    expect(held.sent).toEqual([]);
  });

  it("says the puzzles are unavailable when the file cannot be used, and asks again next time", async () => {
    const { rig: held, deps } = rig();
    const games = createGames(deps);
    held.failing = true;

    expect(await games.start("master")).toBe("unavailable");
    expect(held.sent).toEqual([]);

    held.failing = false;
    expect(await games.start("master")).toBe("started");
    expect(held.loads).toBe(2);
  });

  it("fetches a level's file once", async () => {
    const { rig: held, deps } = rig();
    const games = createGames(deps);

    await games.start("master");
    await games.start("master");

    expect(held.loads).toBe(1);
  });
});

describe("restarting", () => {
  it("starts the same puzzle as a new game with the modes as they are now", () => {
    const { rig: held, deps } = rig();
    const [puzzle] = SAMPLE;
    held.state = { phase: "playing", level: "master", puzzleId: puzzle.id, givens: puzzle.givens, solution: puzzle.solution, mistakesOn: true };
    held.settings = { ...DEFAULT_SETTINGS, mistakesOn: false, repeatsShown: true, hintsOn: false };

    createGames(deps).restart();

    expect(held.sent).toEqual([
      { type: "newGame", level: "master", puzzleId: puzzle.id, givens: puzzle.givens, solution: puzzle.solution, mistakesOn: false, repeatsShown: true, hintsOn: false },
    ]);
  });

  it("does nothing when there is no game", () => {
    const { rig: held, deps } = rig();

    createGames(deps).restart();

    expect(held.sent).toEqual([]);
  });
});
