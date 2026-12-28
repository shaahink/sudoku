# Sudoku for one player

A Sudoku game Shahin is building for his girlfriend, to replace the Sudoku.com app
she plays daily. A Home Screen web app for her iPhone: a Rust core compiled to
WebAssembly under a TypeScript shell, hosted on Vercel, fully offline.

## Read in this order

1. `docs/brief.md` — what she asked for. It always wins.
2. `docs/design.md` — the contract: numbered decisions, the public shapes, the
   rules, the stages. Build from this.
3. `docs/reuse/README.md`, then the `docs/reuse/` file for the stage in hand —
   real code from other projects, with licences. Where a reuse file and the design
   differ, the design wins.
4. `docs/calibration.md` and `docs/reference-app.md` — the evidence behind the
   levels and the flows.

## State (28 Dec 2026)

Design at draft 4. No code yet. Next is Stage 0 in `design.md` §9: a throwaway
touch test page for her phone, plain HTML and TypeScript, no Rust and no gates.
`tools/grade.py` and `tools/bank_check.py` are Python calibration scripts, not
part of the game.

## Rules

- **The brief is hers.** Anything beyond what she asked for is put to her as an
  option first. Do not add features because they are standard in Sudoku apps.
- **Decisions have a status.** LOCKED is not relitigated. PROPOSED is built on and
  challenged in review, not in a diff. OPEN never blocks code: build the strawman.
- **No guide highlights.** No matching-digit tint, no bold matching notes, no
  conflict markers. A hint may mark the cells it is explaining, and nothing else may.
- **Own game, not a copy.** No Sudoku.com name, artwork, layout assets or puzzle
  grids, in the app or in a committed test. Transcribed grids in
  `reference/puzzles/` are calibration data only.
- **`reference/` is gitignored and stays that way.** The recordings show a personal
  phone. Describe what they show in `docs/`; never copy frames into a committed file.
- **Every shipped puzzle has exactly one solution and is solvable by logic alone**,
  using only techniques the hint engine can explain in words.
- **Reuse only from MIT, BSD or public-domain sources**, with the notice kept in
  the file and a line in `THIRD-PARTY.md`. Parts marked idea-only in `docs/reuse/`
  come from GPL-family or unlicensed projects: no code is taken from them.
- **Read the documentation for a pinned tool before using it** (`design.md` §7).
  Several had a major release in 2026.
- **Docs change in the same commit as the behaviour they describe.**
- **No personal details about her in any file.** She is "she" or "the player".
- No remote exists. Do not create one or push without being asked.
