# Design

Draft 5, 28 Dec 2026, amended 29 Dec 2026 (D45, D46). This is the document a fresh session builds from.

- Draft 2 merged a cold review (§11).
- Draft 3 added the owner's decisions and a survey of existing projects (`prior-art.md`).
- Draft 4 merges a deep read of the reusable projects (`reuse/`, seven files, 53
  extracted parts, each checked against its source) and a test of the level
  definitions against 3,300 real puzzles (`calibration.md`). §12 records what changed.
- Draft 5 replaces the staging with the build plan the owner signed off (§9), adds
  GitHub, CI and the release route (§8), and records what the first build changed (§13).

**How the documents fit.** `brief.md` is what she asked for and always wins.
This file is the contract: decisions, public shapes, rules, stages. `reuse/` is the
parts bin: real code from other projects with licences and line references. Where a
`reuse/` file's "Recommended shape" differs from this file, this file wins;
`reuse/README.md` lists every such difference.

Every decision has a number and a status:

- **LOCKED** — stated by the owner or the player. Not relitigated in code.
- **PROPOSED** — designed and assumed. Build on it; challenge it in review, not in a diff.
- **OPEN** — needs an answer from a person or from a device test. Never blocks code;
  proceed on the strawman.

## 1. What matters, in order

1. **The game space.** The puzzle owns the screen. Nothing is on it that she did not ask for.
2. **Touch.** Every tap lands, shows and is acted on without a felt delay. This is
   the part a web app usually gets wrong, so it is measured on her phone, not hoped for.
3. **Faff-free.** No lobby, no ads, no overlays over the grid, no waiting. Opening
   the app shows the game she left.
4. **Quiet rewards.** Her call (D30).
5. **Swappable parts.** One user and an MVP, but built so the shell, the puzzle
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
| D7 | Its own game: own name and look, and no puzzle taken from the reference app, in the app or in a committed test | LOCKED |
| D8 | Target: an iPhone 17 on the latest iOS. Nothing older is supported or tested | LOCKED |
| D9 | Keep it standard: mainstream tools and standard web platform features only. No workaround that depends on one iOS version | LOCKED |
| D10 | A Cargo workspace of four crates, `engine`, `game`, `wasm`, `bankgen`, plus the shell (§3) | PROPOSED |
| D11 | The shell is TypeScript over the Rust core. `engine` and `game` compile to WebAssembly; TypeScript owns the page, the touch handling and offline support | LOCKED |
| D12 | The screen is ordinary page elements and CSS. No canvas, no game engine | PROPOSED |
| D13 | The game is a pure reducer: `apply(state, command) -> state`. The shell owns time, storage, puzzle choice and the screen (§5) | PROPOSED |
| D14 | A hint is the next placement plus the reasoning that justifies it, as structured data held in the game state. The words are written in the shell (§4, §5) | PROPOSED |
| D15 | Puzzles ship as a pre-graded bank made on the owner's machine by `bankgen`, which selects from a public-domain bank of 893,916 puzzles and regrades each with our engine. Nothing is generated, on the phone or off it, in the first release (§4) | PROPOSED |
| D16 | A level is data, not code: which techniques its hardest step may be, and how many skill steps it needs (§4) | PROPOSED |
| D17 | A level exists in the app only once the engine can explain every step its puzzles need | PROPOSED |
| D18 | Saved state is versioned and lives in `localStorage` under three keys: the game in progress, her records, her settings. The game key's format belongs to the `game` crate (§8) | PROPOSED |
| D19 | The app checks for a new version each time it comes to the front. A waiting version is applied before she touches anything, never mid-game (§8) | PROPOSED |
| D20 | The build runs on the owner's machine or in CI and the finished files are deployed. Vercel does not compile Rust | PROPOSED |
| D21 | One gate script, `tools/gates.ps1`, is the verdict. Warnings are errors (§7) | PROPOSED |
| D22 | Portrait iPhone only. Layout is sized from the safe area, with no page scroll. The viewport declares `viewport-fit=cover` | PROPOSED |
| D23 | A press shows at finger-down. Selecting a cell acts at finger-down. Whether a digit commits at finger-down or at lift is settled by the spike (§9) | OPEN (device test, then hers) |
| D24 | One pointer listener per surface, with the cell or key worked out from the touch position. None of the surveyed apps does this, so their per-element handlers are not copied | PROPOSED |
| D25 | A hidden on-device panel shows touch-to-paint time, the time of the last engine call, recent events, the version and whether storage is persisted | PROPOSED |
| D26 | **We write our own engine.** `pencil-puzzles` (MIT) is the model for the step shape and the dependency walk, and a one-off cross-check, not a dependency (§4) | PROPOSED (owner may overturn) |
| D27 | Tooling: Vite and strict TypeScript, no UI framework; `wasm-pack` and `wasm-bindgen`; JSON strings across the boundary; TypeScript types generated from the Rust types by `ts-rs`; `vite-plugin-pwa` with our own service worker file (§3, §8) | PROPOSED |
| D28 | The engine runs on the main thread. No Web Worker | PROPOSED |
| D29 | Code is reused only from MIT, BSD or public-domain sources, copied with its notice and listed in `THIRD-PARTY.md`. GPL, AGPL, LGPL and unlicensed projects are read for ideas only | PROPOSED |
| D30 | Rewards: a finish screen with her time and her best for that level, and a small record page. Nothing appears mid-game | OPEN (hers) |
| D31 | A long press on a digit enters the other kind, once. Only possible if digits commit at lift. A shell change only | OPEN (hers) |
| D32 | Digit-first entry: tap a digit with no cell selected and it stays armed, so each cell tap pencils or places it. Optional drag across cells to paint a note. A shell change, plus one reducer command for the drag | OPEN (hers) |
| D34 | Completed line: no overlay; at most one short flash of that line | OPEN (hers) |
| D35 | Name | OPEN |
| D36 | Two digit rows, one for answers and one for notes, so there is no mode to slip on. Conflicts with her "single row". A shell change only | OPEN (hers) |
| D37 | Pause hides the grid | PROPOSED |
| D38 | After three mistakes she may retry the same puzzle or take a new one | OPEN (hers) |
| D39 | The entry rules she has not been asked about (§5, marked †) | PROPOSED (hers to overturn) |
| D40 | The four level definitions in §4 | PROPOSED until ten starting grids per level arrive |
| D41 | A hint shows the cell, the digit and the reasoning together, and she enters the digit herself. Alternative: reveal in three taps (area, reasoning, digit). A shell change only | OPEN (hers) |
| D42 | Built in three phases: a serial skeleton, parallel lanes by agents in worktrees, a serial integration (§9). D5 holds: ordinary sessions, no Conductor | LOCKED |
| D43 | The first phone check is on the owner's iPhone, once the touch page is deployed. Her phone sees the MVP, not a spike | LOCKED |
| D44 | The MVP is Stages 1 to 3 of draft 4 for Master and Extreme, hints included. Levels 7 and 8 follow | LOCKED |
| D45 | A GitHub repository, public since 29 Dec 2026 by the owner's decision, CI on every push, a preview deploy from `main`, a production deploy from a `v*` tag (§8) | LOCKED |
| D46 | With mistakes off she chooses whether a digit already in its row, column or box shows red. Only repeats, never "not the solution", so unlimited tries give nothing away (§5) | LOCKED |

Dropped: **D33, haptics.** iOS Safari has no vibration API and the hidden-switch
workaround is reported patched in iOS 26.5. Revisit only if iOS ships a supported way.

## 3. Architecture

```
Cargo.toml            workspace members, [workspace.lints], [profile.release]
clippy.toml           the shape-limit numbers
rust-toolchain.toml   the pinned compiler
THIRD-PARTY.md        every copied file: where from, which licence
tools/gates.ps1
crates/
  engine/    Sudoku itself. Grid, candidates, techniques, grader, hint chain,
             brute-force solver. Pure: no I/O, no clock, no randomness, no web types.
  game/      One sitting. State, commands, the reducer, clock maths, undo, the
             saved-game format and its migrations. Depends on engine. Still pure.
  wasm/      The binding. Two exported functions and nothing else. The only crate
             that depends on wasm-bindgen.
  bankgen/   A command-line tool. Reads the public bank, grades, writes the shipped
             bank. Depends on engine. Never shipped to the phone.
shell/
  index.html          viewport, theme colour, the inline first-paint skeleton
  vite.config.ts
  public/bank/        the shipped puzzle files, written by bankgen
  public/vercel.json  headers; travels into the built folder, which is what is deployed
  src/main.ts         start-up order: paint the saved game, load the engine, wire touch
  src/core.ts         loads the WebAssembly module; typed wrappers for the two calls
  src/generated/      TypeScript types written by ts-rs. Committed; the gate checks they are current
  src/render/         build the page once, then render(state)
  src/touch/          the touch layer (§6)
  src/input/          turns touches into commands; the entry options table
  src/hints/          explain(step): the words
  src/persistence/    the three storage keys
  src/bank/           the one module that reads bank files and picks a puzzle
  src/update.ts       version check and apply (§8)
  src/sw.ts           the service worker
  src/panel.ts        the on-device panel (D25)
```

File names inside a crate are a starting point. The crate boundaries, the two
exported functions and the shapes in §4 and §5 are the contract.

**The dependency rule:** `engine` ← `game` ← `wasm` ← shell, and `engine` ← `bankgen`.
Nothing points the other way. Neither `engine` nor `game` may have a web crate
(`wasm-bindgen`, `js-sys`, `web-sys`, `serde-wasm-bindgen`, `tsify`) anywhere in its
dependency tree. Cargo enforces the direction; a gate enforces the rest (§7).

**Why the split earns its keep for one user:**

- Touch is the stated risk. The shell can be rewritten against the same two calls
  and nothing else moves.
- `engine` and `game` are tested natively in milliseconds, with no browser.
- `bankgen` reuses the exact grader the hints use, so a shipped puzzle cannot need
  a step the app cannot explain.

### The boundary (D27, D28)

The whole interface between Rust and TypeScript is two functions:

```rust
// crates/wasm/src/lib.rs
#[wasm_bindgen] pub fn apply(state: &str, command: &str) -> Result<String, JsError>;
#[wasm_bindgen] pub fn load(saved: Option<String>) -> Result<String, JsError>;
```

- **JSON strings cross, nothing else.** `apply` takes the state and one command as
  JSON and returns the new state as JSON. That returned string is exactly what the
  shell writes to storage, so saving costs no second serialisation.
- **Both forward** to `game::apply_json` and `game::load_json`, which hold the
  work and are tested natively. The binding crate is a dozen lines.
- **`load`** takes the raw stored string, or nothing on first run, and returns
  `{ state, migratedFrom, problem }`. It runs migrations, and on a save it cannot
  read it returns the "no game yet" state and names the problem (§8).
- **Types.** `engine` and `game` types derive `serde` and `ts-rs`. `ts-rs`
  writes TypeScript declarations into `shell/src/generated/`; `core.ts` parses the
  returned JSON into those types. Times are `u64` in Rust and plain numbers in
  TypeScript (annotated, because `ts-rs` would otherwise emit `bigint`).
- **Errors.** Things that happen in play (a wrong digit, a refused entry) are
  state, never errors. `apply` returns an error only for malformed input, which
  includes a `NewGame` whose puzzle cannot be played (the solution is not a
  complete valid grid, a given disagrees with it, or nothing is left to play).
  Either is a bug. The shell wraps both calls: any exception, including a WebAssembly trap,
  leaves the last good state on screen and in storage and shows the recovery
  screen (§8).
- **Main thread.** Both calls are short and run where the touch handler runs. A
  worker would add a message hop to every tap, and current iOS suspends idle
  workers, which other projects work around with a version-specific keep-alive
  that D9 rules out.
- **Loading.** `wasm-pack build --target web --release` into `shell/pkg/`
  (gitignored), an explicit `await init(...)` in `core.ts`. The saved game is
  painted from storage before `init` resolves.

Why not typed objects across the boundary: the standard route (`tsify` with
`serde-wasm-bindgen`) pulls `wasm-bindgen` into any crate that derives its types,
which breaks the dependency rule unless every type is duplicated in the binding
crate. Strings avoid both. The per-tap cost is parsing a few kilobytes; it is
shown on the panel and has a budget (§7).

### Where a swap would cut

These are module boundaries, not traits. A trait is added when a second
implementation is real, or a test needs a fake.

| Seam | Today | Could become |
| --- | --- | --- |
| Where puzzles come from | Bank files, read by `src/bank/` | An on-device generator |
| Where state is kept | `localStorage`, behind `src/persistence/` | IndexedDB, a sync service |
| How a step is worded | `explain(step)` in `src/hints/` | Another language, another tone |
| How she enters digits | The options table in `src/input/` | Any of D31, D32, D36 |
| What draws the screen | The shell | A different shell |

Time is not a seam: the shell passes `nowMs` inside each command.

### Rust habits that stand in for SOLID

- Small types that cannot hold a wrong value: `Digit` (1–9), `Cell` (0–80),
  `Candidates` (a 9-bit set). No bare integers crossing a function boundary.
- Enums with exhaustive `match` for techniques and commands, so adding a variant
  makes the compiler list every place that must change.
- Pure functions in the core; effects only at the edge.
- Errors are typed enums. No `unwrap`, `expect` or `panic` outside tests.
- No shared mutable globals. House and peer tables are `const` data.

## 4. Engine

**We write it (D26).** `reuse/engine-pencil-puzzles.md` has the full comparison.
In short: `pencil-puzzles` is well designed but its public hint returns a candidate
removal instead of a placement, it runs a full solver on every hint, it identifies
techniques by strings, and its code breaks our own shape limits. Vendoring it
means owning about 4,800 lines we did not write. Its first five techniques are
about 200 lines. We take three ideas from it: the step shape, steps that record
what they depend on, and the backwards walk that keeps only the steps one
placement needs. Its output on a few puzzles is a useful one-off cross-check, run
in a throwaway folder outside this repo.

### Types

```rust
pub struct Cell(u8);        // 0..=80, row by row from the top left
pub struct Digit(u8);       // 1..=9
pub struct Candidates(u16); // bit (d - 1) set means digit d is still possible
pub struct HouseIndex(u8); // 0..=8
pub enum House { Row(HouseIndex), Column(HouseIndex), Box(HouseIndex) }

// Declaration order is the ladder order. A test asserts it.
pub enum Technique { HiddenSingle, NakedSingle, Pointing, Claiming, NakedPair, HiddenPair }

pub enum Role { Target, Member, Hinge, Pincer }
pub struct PatternCell { pub cell: Cell, pub role: Role, pub candidates: Candidates }
pub struct Removal   { pub cell: Cell, pub digit: Digit }
pub struct Placement { pub cell: Cell, pub digit: Digit }

pub struct Step {
    pub technique: Technique,
    pub digits: Vec<Digit>,          // the digit or digits the pattern is about
    pub pattern: Vec<PatternCell>,   // the cells that form it, as they stood
    pub base: Vec<House>,            // where the pattern is found
    pub cover: Vec<House>,           // where it removes from, when that differs
    pub removes: Vec<Removal>,
    pub places: Option<Placement>,
    pub depends_on: Vec<usize>,      // earlier steps this one relies on
}
```

A `Step` carries no prose. What each technique fills in:

| Technique | `digits` | `pattern` | `base` | `cover` | Result |
| --- | --- | --- | --- | --- | --- |
| Hidden single | the digit | the one cell (`Target`) | the house searched | none | places |
| Naked single | the digit | the cell (`Target`) | none | none | places |
| Pointing | the digit | the box's cells that can hold it (`Member`) | the box | the line | removes it from the rest of the line |
| Claiming | the digit | the line's cells that can hold it (`Member`) | the line | the box | removes it from the rest of the box |
| Naked pair | the two digits | the two cells (`Member`) | the house | none | removes both from the house's other cells |
| Hidden pair | the two digits | the two cells (`Member`) | the house | none | removes every other digit from the two cells |

`Hinge` and `Pincer` are for XY-Wing in Stage 4. Later techniques add enum
variants when they are built, not before (D17).

### Rules

- **Board.** 81 cells, a candidate set for each empty cell, and for every removed
  candidate a record of which step removed it. A removed candidate stays removed:
  placing a digit clears it from the cell's peers and never recomputes anything.
  Removal by a placed digit is plain bookkeeping, not a step. When a digit is
  placed, the record of which step removed a candidate is dropped for that cell
  and for that digit in its peers: the absence is now visible on the board.
- **One technique, one function.** Given a board it returns the first `Step` it
  finds, or nothing. The search order is fixed and written down: houses as rows,
  then columns, then boxes; digits ascending; cells ascending. The same puzzle
  must always produce the same path, or the shipped bank cannot be re-verified.
  Pointing searches boxes, then digits; claiming searches rows, then columns,
  then digits. All pointing is tried before any claiming.
- **Grader.** Apply the earliest technique in the ladder that finds a step, repeat
  until solved or stuck. The grade is whether it solved, the hardest technique
  used, and a count of each. No weighted score: every project surveyed that used
  one let it push puzzles across level lines.
- **Dependencies.** Each technique relies on certain candidates being absent. A
  hidden single relies on the digit being absent from the house's other cells; a
  naked single, on the other digits being absent from its cell; pointing and
  claiming, on the digit being absent from the rest of the base house; a naked
  pair, on the other digits being absent from its two cells; a hidden pair, on its
  two digits being absent from the house's other cells. `depends_on` lists the
  earlier steps that removed any of those. Absences caused by a digit already on
  the board are visible to her and are not dependencies.
- **Hint (D14).** `engine::hint` takes the grid, not a board, because a board can
  carry removals she was never shown. Run the grader from the live board and stop at the first step
  that places a digit. Walk `depends_on` backwards from it and keep only those
  steps, in order. The result is a short chain whose last step places and whose
  earlier steps only remove. Outcomes: a chain, "already solved", or "stuck" (no
  technique we have finds a step).
- **No solver in a hint.** The hint works from a board of givens and correct
  answers, which `game` builds using the solution it already holds (§5). The
  engine never needs to know whether her board is right.
- **No budget counter.** Nothing here is unbounded on a 9×9 grid with this ladder.
- **Uniqueness.** Our own brute-force solver counts solutions up to two. Used by
  `bankgen` and tests only.

The technique functions for singles, locked candidates and subsets, and the
dependency walk, have working models in `reuse/engine-pencil-puzzles.md` (P4, P6,
P7, P8) and `reuse/hints-and-wording.md` (P3).

### Levels (D16, D40)

A **skill step** is any step that is not a single.

| Level | Hardest step is | Skill steps | Drawn from bank ratings | Stage |
| --- | --- | --- | --- | --- |
| Master | a naked or hidden pair | 1 or 2 | 3.0, 3.4 | 2 |
| Extreme | a naked or hidden pair | 3 to 5 | 3.0, 3.4 | 2 |
| Level 7 | a naked triple, hidden triple or X-Wing | any | 3.2, 3.6 | 4 |
| Level 8 | an XY-Wing or Swordfish | any | 3.8, 4.2 | 4 |

- These live in `crates/bankgen/levels.toml`. Tuning a level is an edit there and
  a `bankgen` run.
- **Where this comes from.** Her two measured puzzles both top out at one pair
  step, with 2 and 3 skill steps and over fifty hidden singles each. So Master and
  Extreme are the same tier, split by how much skill work a puzzle needs. That
  split fits both samples and is otherwise a guess: ten starting grids per level
  (brief question 10) will set it properly. Pair-tier puzzles with six or more
  skill steps are common in the bank and held back for now; they are heavier than
  anything she was seen playing.
- **Tested on the real bank** (`calibration.md`): of 300 puzzles at each rating,
  our calibration grader agreed with the published rating on the hardest step for
  91 to 92 per cent at 3.0, 3.4 and 3.6, and 74 to 88 per cent at 3.2, 3.8 and 4.2.
  Supply is ample at every level.
- **Ratings 4.0 and 4.4 are not used.** At those values 83 and nearly 100 per cent
  of the sample needs techniques outside our ladder.
- The published rating is a cross-check, not the definition: a puzzle our engine
  grades into a level but whose published rating is outside that level's list is
  counted, reported and not shipped.
- Naked and hidden pairs are one tier. Which comes first in the ladder only fixes
  the path.

### The bank (D15)

1. `bankgen` reads `hard.txt` from the public bank (321,592 puzzles; public
   domain; kept in the gitignored `crates/bankgen/input/`).
2. For each line: parse, check for exactly one solution, grade, match against the
   level table, compare with the published rating.
3. It keeps the first 500 per level in file order, which is already random, so the
   run is repeatable.
4. It writes `shell/public/bank/<level>.txt`, one puzzle per line as
   `<id> <81 givens> <81 solution digits>`, and `bank.json` with the grader
   version (a fingerprint of its grades for the engine's sample), the ladder, the
   source commit, the settings and the counts. Any change to the ladder or to a
   grade makes the gate fail until `bankgen` is run again. About 90 KB per level before compression.
5. It prints an agreement table of published rating against our hardest step.

Two things to know about these puzzles. About 62 per cent have clues laid out
with 180-degree symmetry; both of her measured puzzles do not. Strawman: ship only
the asymmetric ones, since supply allows it and they will look like hers. And they
come from a different generator from her app's, so whether they feel right is for
her to say. A generator of our own is a later step if they do not.

## 5. Game

### State

One JSON object. Field names are camelCase on the TypeScript side.

| Field | Holds |
| --- | --- |
| `v` | The save format version, starting at 1 |
| `phase` | `none`, `playing`, `paused`, `won` or `lost` |
| `level`, `puzzleId` | Which bank puzzle this is |
| `givens`, `solution` | 81 characters each |
| `answers` | 81 digits, 0 for empty |
| `notes` | 81 nine-bit sets |
| `selected` | A cell or nothing |
| `notesMode` | Whether a plain digit tap pencils |
| `mistakesOn`, `hintsOn` | The two modes, fixed when the game starts |
| `repeatsShown` | With mistakes off, whether a repeated digit shows red. Fixed with the modes, and never true with mistakes on. A save without it reads as off, so the format is still 1 |
| `mistakes`, `hintsUsed` | Counts |
| `elapsedMs`, `lastMs` | The clock (below) |
| `undo` | A stack of at most 200 steps, each holding what changed |
| `hint` | The hint on show, or nothing |

A cell holds an answer or notes, never both.

### Commands

Every command carries `nowMs`. As JSON a command is `{ nowMs, action }`, and the
action is tagged by `type`, for example `{ "type": "enter", "digit": 5, "kind": "answer" }`.

`NewGame { level, puzzleId, givens, solution, mistakesOn, repeatsShown, hintsOn }` ·
`SelectCell { cell }` · `Enter { digit, kind }` where `kind` is `answer` or `note` ·
`Erase` · `ToggleNotesMode` · `Undo` · `RequestHint` · `DismissHint` · `Restart` ·
`Pause` · `Resume` · `Suspend` · `Wake`

The shell decides `kind` from the notes mode and her gesture. That is what makes
D31, D32 and D36 shell changes: the reducer never asks how she chose.

### Rules in the reducer

Rules marked † are strawmen she has not been asked about (D39).

- A given never changes. Nothing but `NewGame`, `Restart`, `Resume` and `Wake` is
  accepted outside `playing`.
- **Answer, mistakes on.** A wrong digit is kept, shown red, and counts. The third
  ends the game (`lost`). † A correct answer is settled: a digit tap or Erase does
  not change it, though Undo still takes it back. † A wrong digit does not clean
  up notes, because it is not a fact. It does replace the notes in its own cell,
  and Undo brings them back.
- **Answer, mistakes off.** Nothing is compared with the solution until the grid
  is full and correct. Nothing is counted, and a full but wrong grid gives no message.
- **Repeats in red (D46).** With mistakes off and `repeatsShown`, an answer of hers
  that equals another digit in its row, column or box is red for as long as that is
  so. Two of her answers that repeat each other are both red; a given never is. A
  digit that is a repeat when entered does not clean up notes, like a red digit with
  mistakes on.
- **Notes clean-up.** Otherwise an answer clears that digit from the notes in its
  row, column and box, and clears the cell's own notes.
- † Entering the answer a cell already shows clears it. No mistake is counted.
  A settled answer is the exception: it stays.
- † A note typed into a cell that holds an answer is refused. Three of the
  surveyed apps silently delete the answer instead, which is the kind of slip she
  is trying to avoid.
- **Erase** clears whatever the selected cell holds, in one step.
- **Undo** takes back one `Enter` or `Erase`, restoring answers and notes exactly,
  including cleaned-up notes. A counted mistake stays counted.
- **Restart** keeps the puzzle and its modes, clears her work, the selection
  and notes mode, and resets the clock and the counts.
  The shell sends a restart as `NewGame` with the same puzzle, so a changed mode
  applies.
- **Win.** Every cell matches the solution.

### The clock

- `elapsedMs` is the time played. `lastMs` is when the clock last advanced, or
  nothing while it is stopped.
- Every command except `Wake` first adds `nowMs - lastMs` to `elapsedMs` if the
  clock is running.
- `Pause` and `Resume` are hers: the grid hides (D37). `Suspend` and `Wake` are
  the shell's, sent when the app is hidden and shown. `Suspend` stops the clock
  without hiding anything. `Wake` restarts it unless she had paused, and never
  adds time.
- The shell sends `Wake` after every load. So time the phone spent with the app
  killed is never counted, whether or not `Suspend` got through.
- If the phone's clock goes backwards, nothing is taken away and counting goes on
  from the new time.

### Hints (D14)

- `RequestHint` is accepted when hints are on, fewer than three have been used and
  the game is in play.
- `game` builds the engine's board from the givens and the answers that match the
  solution. With mistakes on, a red digit is treated as an empty cell.
- With mistakes off, if any answer is wrong the outcome is "something on the board
  is wrong", with no location (brief question 1). No hint is used up.
- A chain uses up one hint. "Stuck" and "already solved" do not.
- The outcome is stored in `state.hint`, so it survives a reload. Any command that
  changes the board, or `DismissHint`, clears it. Notes are part of the board.
- Asking again while a chain is on show changes nothing and uses nothing: it is
  the same chain.
- The candidates of each cited cell are taken from the board and the hint's own
  earlier steps, not from the engine's whole walk, so a digit is never missing
  without a reason.

### Puzzle choice

The shell keeps, per level, the ids of bank puzzles she has played, and picks one
she has not. When a level runs out it says so plainly and the owner ships more; it
never repeats silently. A bank file that cannot be loaded is a different message
from a level that has run out. While a level's puzzles are loading, a second
choice is ignored.

### Tests are command scripts

A script of commands with the expected state. One of them has the shape of the
recorded game in `reference-app.md`: eleven correct answers, one wrong, counter at
one. It is replayed on a puzzle from the public bank, never on the reference
app's grid (D7).

## 6. The screen and the touch rules

**Layout, top to bottom, inside the safe area (D22):**

| Band | Holds | Height on a 390 × 844 pt phone |
| --- | --- | --- |
| Status | Level, mistakes (when on), clock with pause, one menu button | about 44 pt |
| Grid | Square, nearly edge to edge. Cells about 41 pt | about 374 pt |
| Tools | Undo, Erase, Notes, Hint. Each at least 44 pt to touch | about 60 pt |
| Digits | 1–9 in one row, keys about 41 pt wide and 64 pt or more tall | 64 pt or more |
| Slack | Mostly below the digits, clear of the home-indicator swipe zone. The exact split is tuned on her phone | whatever remains |

Cells and digit keys tile their surface edge to edge, so the usual 44 pt minimum
does not apply to them: nine 44 pt cells would not fit the screen. It does apply
to the tools row and the menu.

Restart, new game, theme and the modes live behind the one menu button. "Repeats in
red" is offered there only while mistakes are off. Restart
asks once before clearing her work. A mode change takes effect at the next new game
or restart. The Restart on the lost screen asks too: it sits where the digit
keys were, under the finger that just lost the game. Turned sideways, the app shows the same portrait layout centred; it
does not reflow, and nothing depends on the manifest's orientation field.

The end screens sit below the grid in place of the keys, so nothing covers it.
An open page stops the clock with `Suspend`; closing it sends `Wake`. Nothing
else sends `Wake` while she plays: on a running clock it would drop the time since
the last command. A game that starts while a page is open or the app is hidden
starts with its clock stopped. A level whose puzzles cannot be loaded is said on a
page over her game, which stays as it was. Every
on-screen word of the screens is in `src/screens/words.ts`, and of a hint in
`src/hints/words.ts`, so she can read them all. `dev/gallery.html` shows every screen from fixed data and is not in
the build.

**First paint.** `index.html` carries the background colour and an empty grid
skeleton inline, so the screen is never blank while the engine loads. Time from
launch to a usable board has a budget in the gate.

**Sizing.** The board is a square container. Digits and notes are sized in
container units (starting values: digits `max(15px, 6cqi)`, notes
`max(7px, 2.4cqi)`), notes sit in a fixed 3×3 arrangement so a note never moves,
and digits are tabular.

### Touch rules

Each is checkable with the on-device panel (D25) or by eye.

1. A press is painted at `pointerdown`, in the same frame.
2. Selecting a cell acts at `pointerdown`.
3. Digit and tool keys: finger-down or lift is decided by the spike (D23). At lift,
   sliding off the key cancels, which is how the iOS keyboard forgives a slip. The
   lift position must come from the `pointerup` coordinates: on touch screens the
   event's target stays the element first pressed.
4. Hit areas tile by construction: one listener per surface, position mapped to a
   cell or key and clamped, so there are no dead gaps (D24).
5. No double-tap zoom, no pinch zoom, no text selection, no text magnifier, no
   long-press menu, no tap highlight, no rubber-band scroll. The page never scrolls.
6. A second finger never cancels the first. Presses are taken in the order the
   fingers landed, across the board and both key rows: a key still held when the
   next finger lands is finished first, as a lift where it was, so a digit goes to
   the cell that was selected when it was pressed. A second finger on a key already
   held is the same press.
7. Notes mode is unmistakable, and shown where her finger is: the selected cell's
   border changes with the mode, as do the digit keys and the Notes key. Her one
   lost life in the recording was a mode slip.
8. Nothing animates for longer than about 150 ms, and no animation blocks input.
9. The layout does not shift when a number changes.

Anything that needs the browser's permission (copying her records to the
clipboard) is triggered at lift, because a touch `pointerdown` does not count as a
user action for that purpose.

### The touch layer

| File | What it is | From |
| --- | --- | --- |
| `touch/touch-layer.css` | The page lock: no highlight, selection, callout, overscroll or scroll; safe-area variables; `touch-action: none` on the board and digit row | Copied from an MIT project (`reuse/ios-touch.md` P1, P2) |
| `touch/grid-hit.ts` | `cellIndexAt`, `keyIndexAt`, `isInside`. Pure arithmetic, unit-tested | Ours; no surveyed app has it. Written out in `reuse/ios-touch.md` |
| `touch/touch-layer.ts` | `installSurface(surface, map, handlers)` and `guardMagnifier(surface)` | Ours, modelled on `reuse/ios-touch.md` P3, P4 |
| `touch/long-press.ts` | A hold timer with a movement allowance. Only if D31 is chosen | Adapted (`reuse/ios-touch.md` P7) |

- **The magnifier guard.** CSS alone is reported not to stop the iOS text
  magnifier. The guard cancels the default action of every `touchstart` on the
  board and the digit row, and of `click`. The surveyed project uses a timed
  version that keeps pinch zoom; we forbid pinch, so the unconditional form fits.
- **Page head.** `width=device-width, initial-scale=1, viewport-fit=cover`; a
  theme colour; a 180 × 180 touch icon. Not `user-scalable=no`: nothing relies on it.
- **Long press**, if used: 420 ms to start with, tuned on her phone between 350 and 450.

### The on-device panel (D25)

Opened by a hidden gesture. Shows milliseconds from `pointerdown` to the next
painted frame for recent touches, the duration of the last `apply` call, the last
few events, the app version, and whether the browser has agreed to keep storage.
There is no Mac to attach a debugger from, so this is the only instrument on the
real device.

### Themes

Dark: black background, green grid, pale green for the selected cell's row, column
and box. Light: its own palette, not the reference app's blue. Colours are CSS
variables, so a theme is one block. The system setting picks the first theme; she
can override it.

### The words of a hint

`explain(step)` in `src/hints/` turns a step into a sentence, with an exhaustive
switch over the technique so a new one cannot ship without words. Templates for
the first six were drafted in `reuse/hints-and-wording.md` and reworded for the
screen, for example: "The two ringed cells can only hold 3 or 7. Between them they
use up both, so no other cell in row 4 can hold 3 or 7." Cells are named by row and
column in words, and boxes by where they are ("the top left box"), never as "R4C2".
A hint of one step shows the cell, the digit and the reasoning together. A longer
chain shows one step at a time under the digit keys, with Back and Next, and its
last step names the digit and the cell. While a step is up, the cells of its pattern
are ringed and show their candidates in place of her notes or a red digit. She reads
every template before it ships.

### What is never drawn

A matching-digit tint, bold matching notes, a score, a celebration overlay. Nor a
conflict marker, unless she has chosen repeats in red (D46), and then only the red
digit itself.

## 7. Harness

The same idea as the owner's .NET repos, in Rust terms: an agent can write a
confident sentence, but it cannot make a checker pass.

**Taken from the long-running projects** (Book2Course, the backgammon game,
Conductor, sitekit), because each has paid for itself there:

- One gate script with a fast and a full scope, whose exit code is the verdict.
- Shape limits as errors: a file or function at the limit is split, not annotated.
- Boundaries that are armed: a rule has a canary that proves it can go red.
- Never weaken a measurement to get green. A wrong bar is reported, with evidence.
- A decision log with LOCKED, PROPOSED and OPEN, and docs changed in the same
  commit as the behaviour they describe.
- Prove it on the real thing. A unit test shows what code does with the arguments
  it is handed, not that the phone hands it those arguments.
- A version number she can read out, and her words kept verbatim as the authority.
- A short agent file: reading order, then the few rules that bite hardest.

**Left behind on purpose:** plans and trackers per phase, evidence folders,
per-project complexity budgets, a licence and advisory scan, a second sudoku crate
as a standing cross-check, a hundred-kilobyte engineering manual. If the harness
needs more than this section to describe, it has outgrown the game.

**The harness grows with the code.** Stage 0 is a throwaway touch spike with no
gates at all. The gate script arrives with the first crate, and each check below
arrives with the thing it checks.

**The bar is set once, and every crate must opt in.** `[workspace.lints]` in the
root `Cargo.toml` holds the lint levels, and each crate carries `[lints] workspace
= true`. Cargo does not apply workspace lints to a crate that omits that line, so
the gate fails any crate without it. Clippy runs with warnings as errors.

**Unsafe.** `engine`, `game` and `bankgen` each start with
`#![forbid(unsafe_code)]`, and the gate checks the line is there. It is not in the
workspace lints, because the binding macros in `wasm` generate unsafe code.

**Shape limits, as errors.** Lint levels go in `Cargo.toml`; the numbers go in
`clippy.toml`, because Clippy's defaults are far looser (100 lines, 7 arguments,
nesting off).

| Limit | Value | Enforced by |
| --- | --- | --- |
| Lines per function | 40 | Clippy `too_many_lines`, threshold in `clippy.toml` |
| Arguments per function | 5 | Clippy `too_many_arguments`, threshold in `clippy.toml` |
| Nesting depth | 4 | Clippy `excessive_nesting`, threshold in `clippy.toml` |
| Lines per file | 300 (tests 500) | A small check in the gate script |

Cognitive complexity is not on the list: Clippy's own documentation says that lint
is not a reliable measurement. The TypeScript shell takes the backgammon project's
ESLint limits as they are (300 lines a file, 40 a function, complexity 10). They are
enforced by Oxlint, which has the same rules: `typescript-eslint` supports TypeScript
below 6.1 only, and the pin is 7.1.2.

**Banned in non-test code.** `unwrap`, `expect`, `panic!`, `todo!`, `dbg!` and any
`#[allow]`. `clippy.toml` sets the `allow-*-in-tests` options so tests may still
use them. A suppression must be `#[expect(..., reason = "...")]`. No panic hook
and no console output from Rust: a trap surfaces as an exception the shell catches.

**Boundaries, armed.** A gate lists the dependency tree of `engine` and `game` and
fails if a web crate appears. One canary crate breaks the rule on purpose, and the
gate proves it goes red.

**Reused code (D29).** A file that contains copied code keeps the source's licence
notice at its top, and `THIRD-PARTY.md` lists the file, the source repository and
commit, and the licence. Each `reuse/` part is marked copy, adapt or idea-only;
idea-only parts come from GPL-family or unlicensed projects and no code is taken
from them.

**Pinned versions.** Checked on 28 Dec 2026. Several of these had a major release
this year, so read the documentation for the pinned version before using it; do
not write from memory.

| Tool | Version | Note |
| --- | --- | --- |
| `wasm-bindgen` | 0.2.131 | The command-line tool and the crate must match exactly |
| `wasm-pack` | 0.15.2 | A dev dependency of the shell. Its `wasm-opt` must be told each WebAssembly feature the compiler turns on (`crates/wasm/Cargo.toml`) |
| `ts-rs` | 12.0.1 | Exports when the tests run. `TS_RS_EXPORT_DIR` and `TS_RS_LARGE_INT = "number"` (for `u64`) are set in `.cargo/config.toml` |
| `serde_json` | 1.0.157 | |
| Vite | 8.4.6 | |
| `vite-plugin-pwa` | 2.0.0 | A new major version; confirm option names |
| `workbox-precaching` | 7.4.1 | |
| TypeScript | 7.1.2 | The native compiler. It has no JavaScript API, which is why the linter is Oxlint |
| Oxlint | 1.100.0 | |
| Vitest | 5.1.2 | |
| Playwright | 1.66.1 | Chromium for behaviour, WebKit for the layout check |

`tsify-next`, which two surveyed projects use, has had no release since April 2025
and is not used.

**The gate script.**

| Scope | Runs |
| --- | --- |
| `fast` | format check · clippy · native tests · the boundary check · file-length check · every crate opts in to the workspace lints · the `forbid(unsafe_code)` lines · generated types are current · shell type-check, lint and unit tests |
| `full` | fast · release build · download-size, launch-time and per-call budgets · bank validation · saved-game fixtures · browser tests · ratchet |

**Budgets.** Set from the first measurement, then only tightened: the compressed
size of the WebAssembly file, launch to a usable board, and one `apply` call
(starting target: under 2 ms in the browser test). The numbers live in
`tools/budgets.json`. The size and launch budgets stay unset until the MVP's code is
in, so a skeleton's number does not become a ceiling that then has to be raised; the
gate reports both meanwhile.

Set on 28 Dec 2026 from the whole MVP: the WebAssembly file measured 104,559 bytes
compressed and its budget is 120,000; launch to a usable board measured 160 to 200 ms
on the build machine and its budget is 1,500, which leaves room for the slower CI
runner; one `apply` call measured 0.3 to 0.4 ms against its budget of 2.

**The ratchet.** Three numbers that may only move one way: the test count may not
fall, the count of `#[expect]` suppressions may not rise, a budget may not be
raised. The floors live in `tools/ratchet.json`; `gates.ps1 full -Bump` raises them. The gate scripts are not edited without the owner saying so.

**Testing ladder.**

1. **Technique tests.** Each technique has a board where it fires and one where it
   must not. Boards are our own or from the public bank.
2. **The invariant.** On thousands of bank puzzles, no step ever removes the true
   digit from a cell or places a wrong one. Checked against the brute-force
   solution, so it does not depend on the techniques being right.
3. **Hint tests.** A hint always ends in a placement, the placement is correct,
   every earlier step only removes, and replaying just the chain on the board
   makes the last step findable.
4. **Reducer scenarios.** Command scripts with the expected state (§5).
5. **Bank validation.** Every shipped puzzle has one solution, is solved by the
   engine without getting stuck, sits inside its level's definition, and has a
   published rating on that level's list.
6. **Saved-game fixtures.** One saved game per format version is committed, and
   the current build must load every one of them. A fixture is captured before the
   code that wrote it changes.
7. **Browser tests.** A whole game by taps and an offline launch, in Chromium.
   One layout check in WebKit. These catch regressions; they do not prove touch
   feel or Home Screen behaviour.
8. **Her phone.** The only real judge of feel. The on-device panel plus a short
   checklist per release.

Now and then, outside the gate: mutation testing on `engine`, to see whether the
tests would notice a broken technique.

**Agent instructions.** `CLAUDE.md` stays short: reading order, the rules that bite,
the narrow mid-work loop. Rust concepts new to the owner go in `docs/concepts/`,
one note per idea, not in code comments. Comments say why, never what.

## 8. Storage, offline and updates

### Saving

| Key | Holds | Owned by |
| --- | --- | --- |
| `sudoku.game` | The state JSON, exactly as `apply` returned it | `game` (Rust) |
| `sudoku.records` | Per level: ids played, games finished, best time | The shell |
| `sudoku.settings` | Theme, mistakes on or off, repeats in red on or off, hints on or off | The shell |

- Three keys, so a bad migration of one cannot take the others. Each carries a
  version number.
- The game is written after every command, with no delay or batching.
- When the app is hidden the shell sends `Suspend` and writes, on both
  `visibilitychange` and `pagehide`.
- **Loading** goes through `load`. A save from an older version is migrated, and
  the shell first copies the old string to `sudoku.backup.game.v<N>`. A save from
  a newer version is left untouched and the app says it needs updating. A save
  that will not parse, or fails a consistency check (givens agree with the
  solution, no cell holds both an answer and notes, counts within their limits,
  the phase fits the board), is moved to `sudoku.corrupt.game` and she
  starts clean.
- Records hold summaries only, never a finished game's full state. One surveyed
  app stored a state per finished game and hit the 5 MB limit after about 900 games.
- Every storage call is wrapped: a refused write is shown on the panel, not lost
  in silence. While her game is not being saved, one line above the board says so.
- A bad save that could not be copied aside stays where it is, and no new game is
  written over it. A save that was set aside is said so, until she starts a game.
- A page never writes over a game it did not last read or write. If another page
  of the app has played on, this one reloads from storage, when it is shown again
  or at its next command, whichever comes first.
- Known gap: a win is saved in the game first and counted in the records second.
  If the second write is refused, that win is not counted later.
- Her records can be copied out as text from the menu.
- Records that are damaged are copied to `sudoku.corrupt.records`, and whatever
  can be read is kept. Records and settings from a newer version are left
  untouched, like the game.
- A key whose read was refused is not written over. She can play on, and the
  line above the board says the game is not being saved.
- The app asks the browser to keep its storage. WebKit's stated policy favours
  Home Screen web apps; the panel shows what her phone actually answered.

Models: `reuse/offline-updates-saving.md` P5 to P8.

### Offline

`vite-plugin-pwa` in `injectManifest` mode with our own `src/sw.ts`, which
precaches every built file: the page, the script, the WebAssembly file and the
bank files. The file pattern list must name `.wasm` and the bank's `.txt` and
`.json`, or they are silently left out; the offline browser test proves it by
comparing the built folder with what the worker stored. `vercel.json` is left out
of the list: one file the host does not serve would fail the whole install.

### Updates (D19)

iOS usually resumes a Home Screen app instead of launching it, so "at next launch"
is not an event to rely on.

- A new version never takes over by itself. It installs and waits to be told
  (`registerType: 'prompt'`, no automatic registration script, and a message
  handler in `sw.ts`).
- A new version's files cannot be filled from a stale browser cache. Workbox
  fetches every unhashed file past the cache; this was confirmed in its source
  (`PrecacheController.ts`). Hashed files have a new name each build.
- On start-up, and each time the app becomes visible: if a version is waiting,
  tell it to take over and reload once, before she touches anything. Otherwise ask
  for an update check, at most every five minutes.
- A version that arrives while she is playing waits until the next time she
  leaves and returns. State is saved per command, so the reload loses nothing.
- If she touches the app before the new version has taken over, the reload waits
  until the next time she leaves and returns.
- The update logic starts before the engine loads, so a deploy whose engine is
  broken can still be replaced.
- The page registers the worker itself, with `updateViaCache: 'none'`, so an
  update check does not depend on the host's cache header. The worker claims open
  pages when it activates, so the first visit is already covered.
- If the engine fails to load after a bad deploy, a plain-HTML screen says so and
  offers a reload. Her saved game is untouched.
- The version is shown in the menu.

Working code for the page side and the worker: `reuse/offline-updates-saving.md`
P3 and P4. Its suggestion of an extra cache-busting plugin is not needed, for the
reason above.

### Hosting

Static files on Vercel. `shell/public/vercel.json` travels into the built folder. It
sets the content type for `.wasm` explicitly, lets hashed assets be cached for good,
and stops the service worker file being cached.

### GitHub, CI and release (D45)

- **Repository.** Public, under the owner's account, `origin` the only remote.
  `reference/` stays gitignored. No pull requests: one person, so CI runs on every push.
- **CI.** One workflow on a Linux runner runs `tools/gates.ps1` under PowerShell, so
  the script stays cross-platform. A push to a branch runs the fast gate; a push to
  `main` and every tag run the full gate. Tool versions are the pins in §7.
- **The shipped bank is committed**, so CI validates it and never needs the 32 MB
  source bank.
- **Vercel's Git integration stays off**, so Vercel never tries to compile Rust (D20).
  CI builds, then uploads `shell/dist` with the Vercel CLI.
- **Preview and production.** A push to `main` deploys a preview: the staging copy,
  and the one the owner's iPhone opens. A tag `v0.x.y` deploys to production. Her
  phone only ever sees tagged releases.
- **The version** is the tag, stamped into the build and shown on the panel and in the
  menu, so she can read it out. Anything else names its commit.
- **The deploy step needs a `VERCEL_TOKEN` secret in the repository, and none is set
  yet.** Until then CI runs the gate and skips the deploy, and a release is uploaded
  from the owner's machine once the tag's gate is green: a build with `APP_VERSION`
  set to the tag, then `vercel deploy shell/dist --prod`.
- **A red gate stops the deploy.** Nothing reaches Vercel from a failed run.
- **Rollback** is Vercel's promote of the previous deployment. It is safe only while
  the save format has not changed; after a format change, fix forward.
- **The production address is chosen before she adds the app to her Home Screen.**
  Saved games belong to the address, so changing it later starts her from empty.

## 9. The build plan (D42 to D44)

Signed off by the owner on 28 Dec 2026. It replaces the six stages of draft 4. The
order changed for one reason: her phone is not available for a spike, so the touch
layer is built first from the documentation and desktop tests, checked once on the
owner's iPhone, and judged by her at the MVP. If it is wrong on iOS, the rework is
confined to `shell/src/touch/`.

**Phase 1: the skeleton. One author, serial.** Everything a lane would otherwise
have to agree on with another lane.

| Piece | What it settles |
| --- | --- |
| Toolchain proof | One tap goes through `apply` and paints a digit, on the pinned versions |
| The contract as code | Engine types, the board, one technique as the worked example, the state and the commands, the generated TypeScript types |
| The checks | `gates.ps1`, the lint limits, the boundary canary, the brute-force solver, the command-script runner, the browser-test harness |
| Touch | The touch layer, the hit arithmetic, the layout, the panel, D23 both ways behind a switch |
| CI and the first preview | The gate on GitHub, and a URL for the phone check |

**Phase 2: the lanes. One agent and one worktree each.** A lane owns a folder and
is proved by its own tests. No lane edits `tools/`, `.github/`, a manifest
(`Cargo.toml`, `package.json`, the lock files) or `shell/src/main.ts`; a lane that
needs one of those changed says so in its report. Lanes are merged into `main` one at
a time, with the gate run before the next.

| Wave | Lane | Owns | Proved by |
| --- | --- | --- | --- |
| 1 | Engine: five more techniques, `depends_on`, the hint chain | `crates/engine/` | Technique tests, the invariant on the bank sample, hint tests |
| 1 | Reducer: the entry rules, undo, erase, the clock, both mistake modes, restart, save and load | `crates/game/` | Command scripts, saved-game fixtures |
| 1 | Screens: themes, the menu, pause, the end screens, the record page | `shell/src/render/` | Unit tests on the paint functions; screenshots at phone size |
| 1 | Storage: the three keys, the bank reader and picker, records, settings | `shell/src/persistence/`, `shell/src/bank/` | Unit tests |
| 1 | Offline and updates: the service worker, the update flow | `shell/src/sw.ts`, `shell/src/update.ts` | An offline launch and a two-build update, in the browser |
| 2 | `bankgen` and the level table | `crates/bankgen/`, `shell/public/bank/` | Bank validation, the agreement table |
| 2 | The hint command and its words | `crates/game/`, `shell/src/hints/` | Hint tests, an exhaustive switch |
| 2 | A whole game by taps | `shell/tests/e2e/` | The full gate |

**Phase 3: integration. One author, serial.** The wiring in `main.ts`, the full gate,
the budgets set from the first whole measurement, one cold review, the first tagged
release, and the phone checklist on her phone.

**Where parallel work does not pay**, and is not used: one agent per technique (the
six are a few hundred lines with one fixed search order; it does pay for levels 7 and
8), the touch layer (an agent cannot test feel), and the gates (the checked party does
not write the checker).

**Testing without the phone.** Native Rust tests carry most of the correctness.
Chromium with touch on, at 402 × 874, covers play, resume, offline and updates. WebKit
gets one layout check; it is the desktop build, not iOS Safari. There is no iOS
emulator on Windows and Docker does not provide one.

### The phone checklist

Only a phone can answer these. The owner's iPhone answers them first, from the
preview URL: the panel's Copy button gives the numbers. Her phone confirms them at
the MVP, and she picks D23. Each gets a line in `docs/spike-results.md`.

1. With the magnifier guard on, does `pointerdown` still fire and paint the press?
2. Are double-tap zoom, pinch, the magnifier, the long-press menu and rubber-band
   scroll all gone? With CSS alone, and with the guard?
3. Digits at finger-down or at lift: she tries both behind the switch and picks (D23).
4. At lift, does sliding off a key cancel it?
5. Are the edge cells of each row easy to hit? Is a 41 pt digit key comfortable?
6. Where should the slack go? Log the real safe-area numbers.
7. Touch-to-paint time on the panel. If the owner films her phone in slow motion,
   the reference app beside the spike, frames can be counted for both.
8. Does it open full-screen from the Home Screen with only the manifest, and how
   does the status bar look?
9. What happens when the phone is turned sideways?
10. Is a visual flash enough feedback, given there is no vibration?

## 10. Known unknowns

- Whether one sample per level misreads where Master and Extreme sit. The split in
  §4 fits two puzzles.
- Whether bank puzzles feel like hers.
- How long the engine takes to load on a cold start.
- Whether a version already waiting at a cold start is noticed straight away.
- Whether removing the Home Screen icon wipes her saved data.
- How `vite-plugin-pwa` 2 behaves: it is pinned from its registry and has not been
  built with here.
- Everything in the spike list.

## 11. What the cold review changed

Reviewed 28 Dec 2026 by a fresh agent given the five documents, the deliverable and
the owner's concerns, and told to attack the design.

**Taken.**

| Finding | Change |
| --- | --- |
| A single grader step is not a hint | D14 and §4: a hint is the next placement plus its justifying chain |
| "Applied at next launch" is not an event on iOS | D19 and §8: check on becoming visible; reload into a waiting version before she touches anything |
| Leptos is the weakest fit | D11 reopened; the owner then chose a TypeScript shell |
| Finger-down and long-press cannot both hold on one key | D23 reopened; settled by the spike |
| Touch had no instrument | D25: the on-device panel |
| Five lint claims were wrong | §7 rewritten: per-crate opt-in, thresholds in `clippy.toml`, cognitive complexity dropped, test exemptions |
| Haptics are probably dead on current iOS | D33 dropped |
| WebKit browser tests prove less than claimed | Ladder step 7: Chromium for behaviour, WebKit for one layout check |
| Save details | D18: three keys, capped undo, flush on hide, backup before migrating, saved-game fixtures |
| Five seams contradicted "add a seam when it is real" | §3: module boundaries, not traits; time passed in the command |
| Staging built gates before anyone touched anything | Stage 0 is a one-day touch spike; the harness grows with the code |
| Missing pieces | First-paint skeleton, launch budget, recovery screen, puzzle choice without repeats, records export, pause and end flows, explicit `.wasm` header, pinned versions |
| The `sudoku` crate is AGPL-3.0 | Never a dependency; our own brute-force solver |

**Turned down.**

| Suggestion | Why not |
| --- | --- |
| Cut the canary and the gate self-test | One boundary rule, one canary. It is cheap, and "a rule nobody has seen red does not exist" is the owner's own standard |
| Cut the ratchet | The owner asked for ratchets. Kept to three numbers |
| Replace the test-count floor with mutation testing | The floor stops tests being deleted, which is a different job. Mutation testing is an occasional check, not a gate |
| Put all slack below the digit row | Most of it, not all. The split is tuned on her phone |

## 12. What the reuse assessment changed

Run 28 Dec 2026: seven readers, one per area, each extracting parts from source
into `reuse/`, then two checkers that reopened every cited file. 45 of 53 parts
were confirmed outright; the other 8 had a wrong line number or side claim, noted
in each file. No quoted code was wrong and no licence rule was broken.

**Taken.**

| Finding | Change |
| --- | --- |
| `pencil-puzzles`' public hint removes a candidate, calls a solver every time and breaks our shape limits | D26: we write the engine; it is the model |
| Its steps record what they depend on | §4: `depends_on`, and the backwards walk |
| A hint must know the board is right, but the engine must not solve | §5: `game` builds the engine's board from the solution it already holds |
| Typed objects across the boundary drag a web crate into `game` | §3: JSON strings, types from `ts-rs` |
| Other projects needed an iOS-version workaround to keep a worker awake | D28: main thread |
| Workbox's cache behaviour was unverified | §8: confirmed in its source |
| Nine 44 pt cells do not fit a 390 pt screen | §6: cells and keys tile; 44 pt applies to tools |
| The timed magnifier fix keeps pinch zoom | §6: the unconditional guard |
| On touch screens the lift target is the element first pressed | §6 rule 3: use the lift coordinates |
| Three apps delete an answer when a note is typed over it | §5: refused |
| The reducer was silent on repeats, erase, undo size and time lost to a kill | §5: the entry rules, and `Suspend` and `Wake` |
| One app hit the storage limit by keeping every finished game | §8: records are summaries |
| Levels cannot be cut by published rating alone | §4: levels are defined by our grade; the rating is a cross-check |
| The recorded game as a test would commit the reference app's puzzle | §5: its shape, on a bank puzzle |

**Turned down.**

| Suggestion | Why not |
| --- | --- |
| `tsify-next` types duplicated in the binding crate | A stale fork, and every type written twice. `ts-rs` needs neither |
| A panic hook that logs to the console | There is no console on her phone. The shell catches the exception |
| Level 7 from ratings 3.2, 3.6 and 4.0; level 8 from 3.8, 4.2 and 4.4 | Tested: 4.0 and 4.4 mostly need techniques we do not have |
| Master from ratings 2.6 to 3.4, Extreme from 3.0 alone | Her two puzzles are the same tier; the split is by skill steps |
| Bookkeeping as a technique, and a step budget | Placing a digit clears its peers directly; nothing is unbounded |
| A three-tap hint as the default | Kept as her option (D41); the data serves both |
| Arming a digit inside the reducer | Shell state until she chooses D32 |
| Commands that say "follow the mode" or "the opposite kind" | The shell sends the kind outright; the reducer stays free of gesture logic |
| An extra plugin to bust the cache | Workbox already does it |

## 13. What the first build changed

The skeleton was built on 28 Dec 2026. Each line is something the design said, or
left open, that building it settled.

| Finding | Change |
| --- | --- |
| `typescript-eslint` does not support TypeScript 7 | §7: Oxlint enforces the same limits |
| `wasm-opt` rejects the compiler's default WebAssembly features, and `strip = true` removes the section `wasm-bindgen` reads | `crates/wasm/Cargo.toml` names each feature; the release profile strips debug information only |
| Nothing can be unwrapped outside tests, and writing JSON can in principle fail | §3: `load` returns a `Result`, like `apply` |
| The two boundary functions could only be tested in a browser | §3: they are `game::apply_json` and `game::load_json`; the binding forwards |
| `House::Row(u8)` could hold 12 | §4: `HouseIndex`, the same JSON |
| A command needed a place for `nowMs` beside thirteen kinds of action | §5: `{ nowMs, action }` |
| Two grids made one command twenty times the size of the others | `NewGame` is boxed inside `Action`; the JSON is unchanged |
| Helpers in a `tests/` folder are linted as production code | Reducer scenarios are one test binary, `tests/scenarios/`, with `support` behind `#[cfg(test)]` |
| WebKit does not treat a flex basis as a definite height, so the key rows collapsed to their text | The bands have explicit heights. The WebKit layout check found it and now asserts it |
| `vercel.json` has to be inside the folder that is deployed | It lives in `shell/public/` |
| A size budget taken from a skeleton would have to be raised | §7: size and launch budgets are set in Phase 3 |

Measured on the skeleton: the WebAssembly file is 191 KB, 73 KB compressed; one
`apply` call takes about 0.02 ms in Node; the release bundle is 14 KB of script.
