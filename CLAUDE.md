# Sudoku for one player

A Sudoku game Shahin is building for his girlfriend, to replace the Sudoku.com app
she plays daily. Read `docs/brief.md` before proposing or building anything;
`docs/reference-app.md` and `docs/calibration.md` hold the evidence behind it.

## Rules

- **The brief is hers.** Anything beyond what she asked for is put to her as an
  option first. Do not add features because they are standard in Sudoku apps.
- **No guide highlights.** No matching-digit tint, no bold matching notes, no
  conflict markers. A hint may mark the cells it is explaining, and nothing else may.
- **Own game, not a copy.** No Sudoku.com name, artwork, layout assets or puzzle
  grids. Transcribed grids in `reference/puzzles/` are calibration data only.
- **`reference/` is gitignored and stays that way.** The recordings show a personal
  phone. Describe what they show in `docs/`; never copy frames into a committed file.
- **Every shipped puzzle has exactly one solution and is solvable by logic alone**,
  using only techniques the hint engine can explain in words.
- **No personal details about her in any file.** She is "she" or "the player".
- No remote exists. Do not create one or push without being asked.

## State

No technical decisions have been made (platform, language, engine). `tools/grade.py`
is a Python calibration script, not a commitment to Python.
