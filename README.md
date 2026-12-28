# Sudoku, built for one player

A Sudoku game for one person who plays Sudoku.com at its top two levels every day
and is tired of everything around the puzzle: ads, events, scores, celebrations.
Same core experience, none of the faff, tuned to how she plays.

**Status (28 Dec 2026):** `v0.1.0` is released. Master and Extreme can be played end
to end: 500 puzzles a level, notes, undo, both mistake modes, the clock, hints that
explain themselves, saved games, offline and updates. Next: the phone checklist in
`docs/design.md` §9, then levels 7 and 8.

## Where things are

| Path | What |
| --- | --- |
| `docs/brief.md` | What to build: her words, her answers, what is still open |
| `docs/design.md` | How it gets built: numbered decisions, architecture, touch rules, harness, staging |
| `docs/prior-art.md` | What already exists on GitHub: what to reuse, what to read, what to skip |
| `docs/reuse/` | The parts bin: code extracted from those projects, checked against source. Start at its `README.md` |
| `docs/reference-app.md` | How the app she uses now behaves, its flows, and what gets in her way |
| `docs/calibration.md` | How hard her current puzzles really are, measured |
| `docs/research.md` | Difficulty grading, puzzle generation, ways onto an iPhone, with sources |
| `crates/` | The Rust core: `engine`, `game`, the `wasm` binding, `bankgen` |
| `shell/` | The TypeScript shell: page, touch layer, render, panel, browser tests |
| `tools/gates.ps1` | The gate. `pwsh tools/gates.ps1` (fast) or `pwsh tools/gates.ps1 full` |
| `tools/grade.py` | Calibration scratch: checks a grid has one solution and names the hardest technique it needs |
| `reference/` | Her screenshots and recordings, frames, transcribed grids. **Gitignored** |

## Ground rules

- **Its own game.** Own name, own look. Sudoku's rules are free to use; the
  reference app's branding, artwork and puzzle grids are not ours and never ship.
  Puzzles come from a public-domain bank, regraded by our own engine.
- **`reference/` never enters git.** The recordings show a personal phone.
- **Her brief wins.** Ideas beyond it go to her as options, not into the build.
