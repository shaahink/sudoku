# Sudoku, built for one player

A Sudoku game for one person who plays Sudoku.com at its top two levels every day
and is tired of everything around the puzzle: ads, events, scores, celebrations.
Same core experience, none of the faff, tuned to how she plays.

**Status (28 Dec 2026):** brief agreed, reference app studied, no code and no
technical decisions yet. Name, platform and stack are all open.

## Where things are

| Path | What |
| --- | --- |
| `docs/brief.md` | What to build: her words, her answers, what is still open |
| `docs/reference-app.md` | How the app she uses now behaves, its flows, and what gets in her way |
| `docs/calibration.md` | How hard her current puzzles really are, measured |
| `docs/research.md` | Difficulty grading, puzzle generation, ways onto an iPhone, with sources |
| `tools/grade.py` | Calibration scratch: checks a grid has one solution and names the hardest technique it needs |
| `reference/` | Her screenshots and recordings, frames, transcribed grids. **Gitignored** |

## Ground rules

- **Its own game.** Own name, own look, own puzzles. Sudoku's rules are free to
  use; the reference app's branding, artwork and puzzle grids are not ours and
  never ship.
- **`reference/` never enters git.** The recordings show a personal phone.
- **Her brief wins.** Ideas beyond it go to her as options, not into the build.
