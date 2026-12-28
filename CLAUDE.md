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

Design at draft 5. Phase 1 (the skeleton) is done and the first wave of Phase 2 is
merged (design.md §9): six techniques and the hint chain in the engine, the whole
reducer except the hint command, save and load, the screens, guarded storage with
records and the bank reader. The screens and storage are built but not yet wired
into `shell/src/main.ts`, which still starts one fixed puzzle. Files that open with
`SKELETON` say what they do not do yet. Next: the offline lane, then the second
wave (`bankgen`, the hint command and its words, a whole game by taps), then the
wiring.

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
- `origin` is a private GitHub repository and the only remote. Never make it public
  and never add another. A push to `main` deploys a preview; a `v*` tag deploys to her.
