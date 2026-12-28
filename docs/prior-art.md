# What already exists

Surveyed 28 Dec 2026, before committing to build. Two researchers read source and
issue trackers through the GitHub API; nothing was cloned or run. Findings marked
*(checked)* were confirmed a second time directly.

## Verdicts

**Depend on** means add it as a dependency. **Take pieces** means copy specific code
with its licence notice. **Read** means ideas only, because the licence forbids
more or the fit is poor.

### Engines, graders and puzzle data

| Project | Licence | What it offers | Verdict |
| --- | --- | --- | --- |
| `grantm/sudoku-exchange-puzzle-bank` | Public domain *(checked)* | 893,916 puzzles, each with one solution, rated by Sukaku Explainer's hardest step | **Use as data.** Removes the need for a generator in the first release |
| `emieks/pencil-puzzles` | MIT *(checked)* | Rust. Rates by hardest technique, returns hint steps with their dependencies, generates to a level, 21 techniques, no dependencies | **A model, not a dependency** (design D26, after the deep read in `reuse/engine-pencil-puzzles.md`). Its public hint removes a candidate instead of placing a digit, it runs a solver on every hint, and vendoring means owning about 4,800 lines |
| `komeilmehranfar/sudoku-core` | MIT | TypeScript. 31 techniques and a teaching hint that first reconciles the player's notes | Read. Best hint experience found; wrong language for the core |
| `huangsam/rustoku` | MIT | Rust, 17 techniques, ships a WebAssembly build (186 kB) | Read. Its steps carry no pattern cells, it throws away eliminations after each placement, and it targets difficulty by clue count |
| Simon Tatham's Puzzles, "Solo" | MIT | The clearest generation loop | Read, for when a generator is wanted |
| `t-dillon/tdoku` | BSD | Very fast solver; pool-based generator | Read. Scores by guesses, not techniques |
| `Emerentius/sudoku` | AGPL-3.0 *(checked)* | Typed deduction enum with roles per technique | Read only |
| Sukaku Explainer, HoDoKu | LGPL, GPL | The reference rating tools | Read only. Can be run offline as a cross-check |
| `feadoor/rustdoku` | None | Step enum with chains | Read only. No licence means no reuse rights |
| `sudokuJS`, `sudoku.js` | MIT | Older JavaScript solvers | Skip |

### Apps

| Project | Licence | What it offers | Verdict |
| --- | --- | --- | --- |
| `choganhq/chogan` | MIT | Plain files, no framework: service worker with an update bar, a touch CSS baseline, tests that load saves from old releases, a Sudoku with long-press for the other entry kind | **Take pieces** |
| `medmunds/puzzles-web` | MIT | A WebAssembly core under a TypeScript shell, update logic, and the best iOS Safari workarounds found | **Take pieces** |
| `FreakeyPlays/puzzles` | MIT | A 90-line typed boundary between Rust and TypeScript | **Copy the pattern** |
| `TN1ck/super-sudoku` | MIT | Save layer, phone layout, mode cues | Read. React and Tailwind |
| `axmbo/sudoku-pwa` | MIT | A versioned save format and written decisions | Copy the save shape. Despite the name it has no service worker yet |
| `MathiasLengler/sudoku` | MIT | Rust core, digit-first input with drag | Read. 1.9 MB download and special server headers |
| LibreSudoku, Sudoku-Pi, GNOME Sudoku | GPL-3.0 | Input ideas and busy issue trackers | Read only |
| `sudocle` and three small apps | Mixed | Nothing distinctive | Skip |

Every phone-oriented web Sudoku found draws the grid with page elements, not canvas.

## Lessons for the engine

1. **A step should record what it depends on.** pencil-puzzles' step carries the
   cells that establish the pattern, the houses involved, the changes, and the
   earlier steps it relies on. That last field is what lets a hint be "the next
   placement and only the reasoning it needs". Improvements for our case: a typed
   technique and typed houses, explicit removed candidates, and a role for each
   cell (hinge and pincers for a wing, lines and positions for a fish) so the shell
   can word it.
2. **Difficulty is the hardest technique on one fixed path.** Try techniques in a
   fixed order, easiest first; ordinary candidate clean-up does not count. An easier
   technique listed after a harder one inflates ratings.
3. **Do not use a weighted score to set levels.** Three projects did and all three
   let the score push puzzles across level lines.
4. **Clue count is not difficulty.** In the public bank, 28 givens is the most
   common count in the medium, hard and diabolical files alike.
5. **Eliminations must persist.** One engine recomputes every candidate from the
   placed digits after each placement, silently discarding what earlier steps proved.
6. **Hard puzzles are scarce and uneven.** One generator reports 42 attempts per
   easy puzzle and 1,907 per hard one. In the bank, some mid ratings hold a few
   hundred puzzles where neighbours hold 25,000.
7. **Check uniqueness by brute force first**, then grade. Most rejected candidates
   fail on uniqueness, and brute force finds that faster than the techniques stall.
8. **Rating scales drift between versions of the same tool.** Pin whatever grades
   the shipped bank, and regrade the whole bank when the grader changes.

## Lessons for input and touch

1. **Digit-first entry suits how she pencils.** Two apps add drag-to-paint: the
   first cell touched decides whether the stroke sets or clears the note. Users of
   three apps have asked for faster note entry; one calls the toggle flow "very slow".
2. **A one-shot opposite mode cuts toggling**: long-press a digit to enter the other
   kind once.
3. **Show the mode where the finger is.** One app colours the selected cell's
   border by mode as well as badging the Notes key. This speaks to her lost life.
4. **On iOS, CSS alone does not stop the text magnifier.** One project also cancels
   the default action on a second touch within 750 ms. The baseline CSS (no tap
   highlight, no overscroll, no callout, `touch-action`, safe-area insets) is
   published and can be taken as is.
5. **Fixed slots for notes.** Notes shifted around inside cells in one app until
   each digit got its own place in a 3×3 layout. Container-relative font sizes keep
   them legible.
6. **Keep per-tap engine calls on the main thread.** One project reports that
   current iOS suspends idle background workers and takes about a second to wake them.

## Lessons for offline, updates and saving

1. **A new version must never take over by itself on install.** The two careful
   projects make the new service worker wait for a message from the page. Two others
   take over at once, which is how a game gets swapped mid-play.
2. **Fetch the new version's files bypassing the browser cache.** One project had
   old files copied into a new version's cache because the host allowed ten minutes
   of caching.
3. **Save on every move and flush when the page is hidden.**
4. **A versioned save format, and tests that load real saves from old releases.**
5. **`localStorage` is enough for one game**, and avoids a live Safari bug that
   drops IndexedDB connections.

## What users of these apps keep asking for

- Faster notes (the most repeated request).
- Mistake checking that does not leak the answer: "show visible duplicates" kept
  apart from "compare with the solution".
- Undo and redo that cover notes.
- Controls placed lower, and edge taps that do not hit pause by accident.
- A finish dialog that does not cover the board.
- Complaints about generated puzzles that cannot be solved without guessing.
- Same-digit highlighting in notes is a frequent request. She asked for the
  opposite, which is a reason not to copy defaults.

## Not verified

- Nothing was built or run, so no WebAssembly build, download size of our own, or
  iPhone behaviour is confirmed.
- No project's tracker held a report of iOS clearing saved data or serving a stale
  version, so those risks are unmeasured, not absent.
- Whether the public bank's puzzles feel like hers. They were generated by QQWing;
  hers come from an unknown generator.

## Sources

- https://github.com/grantm/sudoku-exchange-puzzle-bank
- https://github.com/emieks/pencil-puzzles
- https://github.com/komeilmehranfar/sudoku-core
- https://github.com/huangsam/rustoku
- https://github.com/chrisboyle/sgtpuzzles
- https://github.com/t-dillon/tdoku
- https://github.com/Emerentius/sudoku
- https://github.com/SudokuMonster/SukakuExplainer
- https://github.com/wyzelli/HoDoKu
- https://github.com/choganhq/chogan
- https://github.com/medmunds/puzzles-web
- https://github.com/FreakeyPlays/puzzles
- https://github.com/TN1ck/super-sudoku
- https://github.com/axmbo/sudoku-pwa
- https://github.com/MathiasLengler/sudoku
- https://github.com/kaajjo/LibreSudoku
- https://github.com/Couch-Chilis/Sudoku-Pi
