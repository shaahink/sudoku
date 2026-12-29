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

## State (29 Dec 2026)

Design at draft 5. Phases 1 and 2 of the build plan are merged (design.md §9) and
the app is wired: it starts from her saved game or the level choice, deals puzzles
from the shipped bank (500 Master, 500 Extreme), plays by the whole of §5 with
hints and all three ways of treating mistakes (D46), saves after every command, works
offline and updates when she leaves and returns. The whole-game browser tests, the
budgets and one cold review are done (its fixes are in). Left: the phone checklist (design.md §9), and levels 7 and 8.

## Working here

- `pwsh tools/gates.ps1` is the verdict; `pwsh tools/gates.ps1 full` adds the release
  build and the browser tests. Run it before saying something works.
- In `shell/`: `npm run wasm` builds the engine into `shell/pkg/`, `npm run dev` serves
  the app, `npm run build` then `npm run e2e` runs the browser tests.
- `cargo test` rewrites `shell/src/generated/`. Commit what it writes.
- `tools/gates.ps1`, `tools/budgets.json`, `tools/ratchet.json` and `.github/` are not
  edited without the owner saying so.
- `tools/grade.py` and `tools/bank_check.py` are Python calibration scripts, not part
  of the game.

## Rules

- **The brief is hers.** Anything beyond what she asked for is put to her as an
  option first. Do not add features because they are standard in Sudoku apps.
- **Decisions have a status.** LOCKED is not relitigated. PROPOSED is built on and
  challenged in review, not in a diff. OPEN never blocks code: build the strawman.
- **No guide highlights.** No matching-digit tint, no bold matching notes, no
  conflict markers but the one she asked for: with mistakes off she can have repeated
  digits in red (D46). A hint may mark the cells it is explaining, and nothing else may.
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
- `origin` is a public GitHub repository (the owner's decision, 29 Dec 2026) and the
  only remote: everything committed can be read by anyone. Never add another remote.
- A push to `main` is meant to deploy a preview and a `v*` tag to deploy to her. CI
  skips both until a `VERCEL_TOKEN` secret is set (design.md §8).
