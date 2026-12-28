/** The files the app ships, read by the app's own reader. */

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEVELS } from "../model";
import { bankUrl } from "./load";
import { parseBank } from "./parse";

interface BankInfo {
  readonly levels: readonly { readonly id: string; readonly shipped: number }[];
}

const publicFolder = new URL("../../public/", import.meta.url);

function read(path: string): string {
  return readFileSync(new URL(path, publicFolder), "utf8");
}

const info = JSON.parse(read("bank/bank.json")) as BankInfo;

describe("the shipped bank", () => {
  it("has a file for each level of the app, and no other", () => {
    expect(info.levels.map((level) => level.id)).toEqual(LEVELS);
    const expected = [...LEVELS.map((level) => `${level}.txt`), "bank.json"];
    expect(readdirSync(new URL("bank/", publicFolder)).toSorted()).toEqual(expected.toSorted());
  });

  it.each(LEVELS)("%s parses with no problems and holds the count bank.json states", (level) => {
    const bank = parseBank(read(bankUrl(level)));
    expect(bank.problems).toEqual([]);
    expect(bank.puzzles.length).toBeGreaterThan(0);
    expect(bank.puzzles).toHaveLength(info.levels.find(({ id }) => id === level)?.shipped ?? -1);
  });

  it("uses no id twice, whichever level it is in", () => {
    const ids = LEVELS.flatMap((level) => parseBank(read(bankUrl(level))).puzzles).map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
