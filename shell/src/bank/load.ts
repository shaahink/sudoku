/**
 * Fetches one level's bank file. The address is relative to the page, so it
 * works wherever the app is hosted and is answered by the offline cache.
 */

import type { LevelId } from "../model";
import { parseBank, type Bank } from "./parse";

export type BankLoad =
  | { readonly ok: true; readonly bank: Bank }
  | { readonly ok: false; readonly reason: string };

type Fetch = (url: string) => Promise<Pick<Response, "ok" | "status" | "text">>;

export function bankUrl(level: LevelId): string {
  return `bank/${level}.txt`;
}

export async function loadBank(level: LevelId, get: Fetch = (url) => fetch(url)): Promise<BankLoad> {
  try {
    const response = await get(bankUrl(level));
    if (!response.ok) {
      return { ok: false, reason: `the server answered ${response.status}` };
    }
    const bank = parseBank(await response.text());
    // An empty file, or a web page sent in its place, is not a level she has finished.
    return bank.puzzles.length === 0
      ? { ok: false, reason: "the file holds no puzzles" }
      : { ok: true, bank };
  } catch (error) {
    return { ok: false, reason: String(error) };
  }
}
