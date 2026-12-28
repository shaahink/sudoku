import { describe, expect, it } from "vitest";
import { bankUrl, loadBank } from "./load";
import { bankLine, SAMPLE } from "./sample-lines";

const text = SAMPLE.map(bankLine).join("\n");

describe("loadBank", () => {
  it("asks for the level's file relative to the page, wherever the page is", async () => {
    const asked: string[] = [];
    await loadBank("extreme", async (url) => {
      asked.push(url);
      return new Response(text);
    });
    expect(asked).toEqual([bankUrl("extreme")]);
    expect(new URL(bankUrl("extreme"), "https://example.test/some/where/").href).toBe(
      "https://example.test/some/where/bank/extreme.txt",
    );
  });

  it("gives the puzzles, with any line it could not use", async () => {
    const loaded = await loadBank("master", async () => new Response(`${text}\nrubbish\n`));
    expect(loaded).toEqual({
      ok: true,
      bank: { puzzles: SAMPLE, problems: [{ line: 4, reason: expect.any(String) }] },
    });
  });

  it("reports a failed fetch, a missing file and a file that is not a bank", async () => {
    const offline = await loadBank("master", () => Promise.reject(new TypeError("no network")));
    expect(offline).toEqual({ ok: false, reason: "TypeError: no network" });

    const missing = await loadBank("master", async () => new Response(text, { status: 404 }));
    expect(missing).toEqual({ ok: false, reason: "the server answered 404" });

    const page = await loadBank("master", async () => new Response("<!doctype html>\n<html></html>"));
    expect(page).toEqual({ ok: false, reason: "the file holds no puzzles" });
  });
});
