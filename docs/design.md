# Design

Draft 1, 28 Dec 2026. Read `brief.md` first; this document is how the brief gets built.

Every decision has a number and a status, the same convention as the backgammon
project:

- **LOCKED** — stated by the owner or the player. Not relitigated in code.
- **PROPOSED** — designed and assumed. Build on it; challenge it in review, not in a diff.
- **OPEN** — needs an answer from a person or from a device test. Never blocks code;
  proceed on the strawman.

## 1. What matters, in order

1. **The game space.** The puzzle owns the screen. Nothing is on it that she did not ask for.
2. **Touch.** Every tap lands, shows, and is acted on at finger-down. This is the
   part a web app usually gets wrong, so it is designed and tested, not hoped for.
3. **Faff-free.** No lobby, no ads, no overlays over the grid, no waiting. Opening
   the app shows the game she left.
4. **Quiet rewards.** Something to come back to (her times, her record) that never
   interrupts a game. See D30.
5. **Swappable parts.** One user and an MVP, but built so the UI shell, the puzzle
   source and the storage can each be replaced without touching the others.

MVP mindset: one user, one phone, one orientation. No accounts, no server, no
analytics, no settings she did not ask for, no tablet or desktop layout.

## 2. Decisions

| # | Decision | Status |
| --- | --- | --- |
| D1 | A web app added to her iPhone Home Screen, not a native app | LOCKED |
| D2 | Hosted on Vercel as static files. No backend | LOCKED |
| D3 | Works fully offline; state lives on the device | LOCKED |
| D4 | Rust | LOCKED |
| D5 | Built in ordinary sessions, without Conductor | LOCKED |
| D6 | Feedback through a Telegram group with her as observer | LOCKED |
| D7 | Its own game: own name, look and puzzles | LOCKED |
| D10 | A Cargo workspace of four crates: `engine`, `game`, `app`, `bankgen` (§3) | PROPOSED |
| D11 | The UI is Leptos, client-side rendered, built with Trunk | PROPOSED |
| D12 | The UI is ordinary page elements and CSS. No canvas, no game engine | PROPOSED |
| D13 | The game is a pure reducer: `apply(state, command) -> state`. The shell owns time, storage and the screen | PROPOSED |
| D14 | The engine returns hints as structured steps; the words are written in the shell | PROPOSED |
| D15 | Puzzles ship as a pre-graded bank made on the owner's machine by `bankgen`. Nothing is generated on the phone | PROPOSED |
| D16 | A level is data (allowed techniques, floor, ceiling), not code | PROPOSED |
| D17 | A level exists in the app only once the engine can explain every step its puzzles need | PROPOSED |
| D18 | Saved state is one versioned JSON document in `localStorage`, written after every command | PROPOSED |
| D19 | A new version takes over only at launch, never during a game | PROPOSED |
| D20 | The build runs on the owner's machine or in CI and the finished files are deployed. Vercel does not compile Rust | PROPOSED |
| D21 | One gate script, `tools/gates.ps1`, is the verdict. Warnings are errors (§7) | PROPOSED |
| D22 | Portrait iPhone only. Layout is sized from the safe area, with no page scroll | PROPOSED |
| D23 | Input acts on finger-down. No gesture is required anywhere; there is no dragging | PROPOSED |
| D30 | Rewards: a finish screen with her time and her best for that level, and a small record page. Nothing appears mid-game | OPEN (hers) |
| D31 | A long press on a digit enters the other kind (note in answer mode, answer in notes mode) | OPEN (hers) |
| D32 | "Digit lock": tap a digit with no cell selected and it stays armed, so each cell tap pencils that digit | OPEN (hers) |
| D33 | Haptic tick on entry, using the hidden-switch workaround | OPEN (device test) |
| D34 | Completed line: no overlay; at most one short flash of that line | OPEN (hers) |
| D35 | Name | OPEN |

## 3. Architecture

```
crates/
  engine/    Sudoku itself. Grid, candidates, techniques, grader, brute-force solver.
             Pure. No I/O, no clock, no randomness it does not receive, no web types.
  game/      One sitting. State, commands, the reducer, settings, undo, mistakes, timer maths.
             Depends on engine and serde. Still pure.
  app/       The web shell. Leptos views, pointer handling, themes, and the adapters
             for storage, clock, haptics and the puzzle bank.
  bankgen/   A command-line tool. Generates, grades and writes the puzzle bank.
             Depends on engine. Never shipped to the phone.
```

**The dependency rule:** `engine` ← `game` ← `app`, and `engine` ← `bankgen`.
Nothing points the other way, and neither `engine` nor `game` may have a web or
browser crate anywhere in its dependency tree. Cargo enforces the direction; a gate
enforces the "no web crate" part (§7).

**Why this split earns its keep for one user:**

- Touch is the stated risk. If Leptos fights it, `app` is rewritten against the same
  `game` API and nothing else moves.
- `engine` and `game` are tested natively in milliseconds, with no browser.
- `bankgen` reuses the exact grader the app's hints use, so a shipped puzzle cannot
  need a step the app cannot explain.

**The seams (the Rust form of "depend on abstractions"):**

| Seam | Trait or type | First implementation | Could become |
| --- | --- | --- | --- |
| Where puzzles come from | `PuzzleSource` | Bundled bank file | On-device generator |
| Where state is kept | `GameStore` | `localStorage` | IndexedDB, a sync service |
| What time it is | `Clock` | Browser clock | A fake in tests |
| Physical feedback | `Haptics` | Hidden-switch workaround, or nothing | Whatever iOS allows next |
| How a step is worded | `explain(step) -> text` in `app` | English | Another language, another tone |

Traits live where they are used (`app`), not in a shared "interfaces" crate. A seam
is added when a second implementation is real or a test needs a fake, not before.

**Rust habits that stand in for SOLID here:**

- Small types that cannot hold a wrong value: `Digit` (1–9), `Cell` (0–80),
  `Candidates` (a 9-bit set). No bare integers crossing a function boundary.
- Enums with exhaustive `match` for techniques, commands and levels, so adding a
  variant makes the compiler list every place that must change.
- Pure functions in the core; effects only at the edge.
- Errors are typed enums. No `unwrap`, `expect` or `panic` outside tests.
- No shared mutable globals.

## 4. Engine

**Board model.** 81 cells; each empty cell holds a candidate set. Houses and peers
are precomputed tables.

**Techniques.** Each is one function: given a board, return the first `Step` it
finds or nothing. A `Step` carries the technique, the cells and houses it reasons
from, and what follows: digits to place or candidates to remove. It carries no prose.

**Ladder for the first release** (covers Master and Extreme as measured in
`calibration.md`): hidden single, naked single, locked candidates, naked pair,
hidden pair. Next: triples, quads, X-Wing (level 7); then XY-Wing, Swordfish
(level 8). Chains only if they can be explained in two sentences.

**Grader.** Apply the easiest technique that finds a step, repeat until solved or
stuck. The grade is the hardest technique used plus a count of each.

**Hint.** The same function, run on the live board. It needs the board's true
candidates, not her pencil marks, so the engine computes its own. If the board
disagrees with the solution there is no logical next step, and the hint says so
(brief, open question 1).

**Uniqueness.** A separate brute-force solver counts solutions up to two. Used by
`bankgen` and by tests, never by a hint.

**Levels as data.** A level names its allowed techniques, a required hardest
technique (the floor) and optional count ranges. Tuning a level is an edit to a
table followed by a `bankgen` run.

## 5. Game

**State.** The puzzle and its solution, her answers, her notes, the selected cell,
notes mode, the mistake count, hints used, elapsed time, an undo stack, and the
settings in force (mistakes on or off, hints on or off).

**Commands.** `SelectCell`, `EnterDigit`, `Erase`, `ToggleNotesMode`, `Undo`,
`RequestHint`, `Restart`, `NewGame(level)`, `Pause`, `Resume`. The shell turns taps
into commands; nothing else changes state.

**Rules in the reducer.**
- Mistakes on: a wrong answer is kept, shown red, and counts. The third ends the game.
- Mistakes off: nothing is compared with the solution until the grid is full and correct.
- An answer clears that digit from notes in the same row, column and box.
- Undo restores answers and notes exactly. A counted mistake stays counted.
- Restart keeps the puzzle, clears her work, resets the clock and the counts.
- Time is stored as accumulated milliseconds. The shell says when it started and stopped.

**Why a reducer.** Undo, save, restore, and tests are all the same operation:
replay commands. The recorded Extreme game from `reference-app.md` becomes a test:
eleven answers, one mistake, counter at 1.

## 6. The screen and the touch rules

**Layout, top to bottom, inside the safe area (D22):**

| Band | Holds | Height on a 390 × 844 pt phone |
| --- | --- | --- |
| Status | Level, mistakes (when on), clock with pause, one menu button | about 44 pt |
| Grid | Square, nearly edge to edge. Cells about 41 pt | about 374 pt |
| Tools | Undo, Erase, Notes, Hint | about 60 pt |
| Digits | 1–9 in one row, keys about 41 pt wide and 64 pt or more tall | 64 pt or more |
| Slack | Split above the status band and below the digits | whatever remains |

Restart, new game, theme and the two modes live behind the one menu button. Restart
asks once before clearing her work.

**Touch rules (D23).** Each is checkable in a browser test or on her phone.

1. A control acts on `pointerdown`. Nothing waits for `click`.
2. The pressed state is painted in the same frame as the action.
3. Hit areas tile. The nine digit keys cover the full width with no dead gaps, and
   each cell's whole square is its target.
4. No double-tap zoom, no pinch zoom, no text selection, no long-press menu, no tap
   highlight, no rubber-band scroll. The page never scrolls.
5. A second finger never cancels the first.
6. Notes mode is unmistakable: the digit keys change style and so does the Notes
   key. Her one lost life in the recording was a mode slip.
7. Nothing animates for longer than about 150 ms, and no animation blocks input.
8. The layout does not shift when a number changes: tabular digits, fixed cell sizes.

**Themes.** Dark: black background, green grid, pale green for the selected cell's
row, column and box. Light: its own palette, not the reference app's blue. Colours
are CSS variables, so a theme is one block. The system setting picks the first
theme; she can override it.

**What is never drawn.** A matching-digit tint, bold matching notes, a conflict
marker, a score, a celebration overlay.

## 7. Harness

The same idea as the owner's .NET repos, in Rust terms: an agent can write a
confident sentence, but it cannot make a checker pass.

**Taken from the long-running projects** (Book2Course, the backgammon game,
Conductor, sitekit), because each has paid for itself there:

- One gate script with a fast and a full scope, whose exit code is the verdict.
- Shape limits as errors: a file or function at the limit is split, not annotated.
- Boundaries that are armed: every rule has a canary that proves it can go red.
- Never weaken a measurement to get green. A wrong bar is reported, with evidence.
- A decision log with LOCKED, PROPOSED and OPEN, and docs changed in the same
  commit as the behaviour they describe.
- Prove it on the real thing. A unit test shows what code does with the arguments
  it is handed, not that the phone hands it those arguments. Touch, offline launch
  and updates are proven against the built app, and finally on her phone.
- A version number she can read out, and her words kept verbatim as the authority.
- A short agent file: reading order, then the few rules that bite hardest.

**Left behind on purpose**, because this is one small game for one player: plans
and trackers per phase, evidence folders, per-project complexity budgets, custom
checkers beyond the three named below, a hundred-kilobyte engineering manual. If
the harness needs more than this section to describe, it has outgrown the game.

**The bar is set once.** `[workspace.lints]` in the root `Cargo.toml`, inherited by
every crate, so no crate opts out. `unsafe` is forbidden. Clippy runs with warnings
as errors.

**Shape limits, as errors.**

| Limit | Value | Enforced by |
| --- | --- | --- |
| Lines per function | 40 | Clippy `too_many_lines` |
| Cognitive complexity | 15 | Clippy `cognitive_complexity` |
| Arguments per function | 5 | Clippy `too_many_arguments` |
| Nesting depth | 4 | Clippy `excessive_nesting` |
| Lines per file | 300 (tests 500) | A small check in the gate script |

**Banned in non-test code.** `unwrap`, `expect`, `panic!`, `todo!`, `dbg!`,
printing to the console, and any `#[allow]`. A suppression must be `#[expect(...,
reason = "...")]`, which fails the build once it is no longer needed.

**Boundaries, armed.** A gate lists each core crate's dependency tree and fails if
a web or browser crate appears. Each boundary rule has a canary that breaks it, and
the gate's own self-test proves the rule goes red.

**The gate script.**

| Scope | Runs |
| --- | --- |
| `fast` | format check · clippy · native tests for `engine`, `game`, `bankgen` · boundaries · file-length check |
| `full` | fast · release web build · download-size budget · bank validation · browser tests · ratchet · licence and advisory check |

**The ratchet.** The test count may not fall. The number of `#[expect]` suppressions
may not rise. A size budget may not be raised. The gate scripts may not be edited
without the owner saying so.

**Testing ladder.**

1. **Technique tests.** Each technique has a board where it fires and one where it must not.
2. **The invariant.** On thousands of random puzzles, no step ever removes the true
   digit from a cell or places a wrong one. This is checked against the brute-force
   solution, so it does not depend on the techniques being right.
3. **A second opinion.** An existing Rust sudoku crate, as a test-only dependency,
   grades the same corpus. Disagreements are read, not averaged.
4. **Reducer scenarios.** Scripts of commands with the expected state, including
   the recorded game.
5. **Bank validation.** Every shipped puzzle has one solution, sits inside its
   level's band, and is solved by the engine without getting stuck.
6. **Browser tests.** WebKit at an iPhone viewport with touch: a whole game by taps,
   no scroll at any point, target sizes, reload restores the game, offline launch works.
7. **Her phone.** The only real judge of feel. A short checklist per release.

**Agent instructions.** `CLAUDE.md` stays short: reading order, the rules that bite,
the narrow mid-work loop. Rust concepts new to the owner go in `docs/concepts/`,
one note per idea, not in code comments. Comments say why, never what.

## 8. Storage, offline and updates

- State is saved after every command. Launch restores it before first paint, so
  the app opens on her game.
- The app asks the browser to keep its storage. Whether iOS honours that for a
  Home Screen app is to be verified on her phone.
- A service worker caches the app, the engine and the bank on first load.
- A new version is fetched in the background and applied at the next launch, before
  the board is shown. A saved game from an older version is migrated by schema
  version, or kept playable as it was.
- The version is shown in the menu, so "which build do you have" has an answer.

## 9. Staging

| Stage | She gets | Needs |
| --- | --- | --- |
| 0 | Nothing yet | Workspace, lints, gate script, canaries, empty app deployed |
| 1 | A playable grid on her phone: answers, notes, undo, erase, both themes, one hard-coded puzzle | `game`, the screen, the touch rules |
| 2 | Master and Extreme, both mistake modes, timer, restart, saves and resumes, offline | `engine` ladder to pairs, `bankgen`, storage, service worker |
| 3 | Hints that explain the next step | Step wording for the five techniques |
| 4 | Level 7, then level 8 | More techniques, each with wording; more sample grids to calibrate |
| 5 | Whatever she asks for | The Telegram group |

Stage 1 exists to put touch in her hands before anything else is built on it.

## 10. Known unknowns

- Whether Leptos adds any delay between `pointerdown` and paint on her phone.
- Whether the haptic workaround works in a Home Screen app on her iOS version.
- How rare level 8 puzzles are, and so how long `bankgen` runs.
- Whether one sample per level misreads where Master and Extreme sit.
- Whether iOS ever clears storage for an installed web app that is opened daily.
- Whether browser tests on Windows WebKit predict Safari on iOS closely enough to be worth their upkeep.
