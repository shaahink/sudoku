# Design

Draft 3, 28 Dec 2026. Draft 1 went to a cold reviewer the same day; §11 records
what changed and what was turned down. Draft 3 adds the owner's decisions (D8, D9,
D11) and what a survey of existing projects changed (D15, D26, D27; see
`prior-art.md`). Read `brief.md` first; this document is how the brief gets built.

Every decision has a number and a status, the same convention as the backgammon
project:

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
| D7 | Its own game: own name and look, and no puzzle taken from the reference app | LOCKED |
| D8 | Target: an iPhone 17 on the latest iOS. Nothing older is supported or tested | LOCKED |
| D9 | Keep it standard: mainstream tools and standard web platform features only. No workaround that depends on one iOS version | LOCKED |
| D10 | A Cargo workspace: `engine`, `game`, a thin `wasm` binding crate, `bankgen`, plus the shell (§3) | PROPOSED |
| D11 | The shell is TypeScript over the Rust core. `engine` and `game` compile to WebAssembly; TypeScript owns the page, the touch handling and offline support (§3) | LOCKED |
| D12 | The screen is ordinary page elements and CSS. No canvas, no game engine | PROPOSED |
| D13 | The game is a pure reducer: `apply(state, command) -> state`. The shell owns time, storage, puzzle choice and the screen | PROPOSED |
| D14 | A hint is the next placement plus the reasoning that justifies it, returned as structured data. The words are written in the shell | PROPOSED |
| D15 | Puzzles ship as a pre-graded bank made on the owner's machine by `bankgen`. Nothing is generated on the phone. For the first release `bankgen` does not generate: it selects from a public-domain bank of 893,916 rated puzzles and regrades each with our engine (§4) | PROPOSED |
| D26 | **Write the engine or adopt one.** `pencil-puzzles` (Rust, MIT) already rates by technique and returns hint steps with their dependencies. Strawman: a half-day spike against our two measured grids, then decide (§4) | OPEN (owner) |
| D27 | Tooling: Vite and strict TypeScript with no UI framework; `wasm-pack` and `wasm-bindgen`, with TypeScript types derived from the Rust types; `vite-plugin-pwa` for the service worker, in the mode where a new version waits to be told | PROPOSED |
| D16 | A level is data (allowed techniques, floor, ceiling), not code | PROPOSED |
| D17 | A level exists in the app only once the engine can explain every step its puzzles need | PROPOSED |
| D18 | Saved state is a versioned snapshot in `localStorage`, in three separate keys: the game in progress, her records, her settings | PROPOSED |
| D19 | The app checks for a new version each time it comes to the front. A waiting version is applied before she touches anything, never mid-game | PROPOSED |
| D20 | The build runs on the owner's machine or in CI and the finished files are deployed. Vercel does not compile Rust | PROPOSED |
| D21 | One gate script, `tools/gates.ps1`, is the verdict. Warnings are errors (§7) | PROPOSED |
| D22 | Portrait iPhone only. Layout is sized from the safe area, with no page scroll | PROPOSED |
| D23 | A press shows at finger-down. Selecting a cell acts at finger-down. Whether a digit commits at finger-down or at lift is settled by the spike (§9) | OPEN (device test, then hers) |
| D24 | One pointer listener per surface, with the cell or key worked out from the touch position | PROPOSED |
| D25 | A hidden on-device panel shows touch-to-paint time, recent events, the version and whether storage is persisted | PROPOSED |
| D30 | Rewards: a finish screen with her time and her best for that level, and a small record page. Nothing appears mid-game | OPEN (hers) |
| D31 | A long press on a digit enters the other kind. Only possible if digits commit at lift | OPEN (hers) |
| D32 | Digit-first entry: tap a digit with no cell selected and it stays armed, so each cell tap pencils or places it. Matches how she played in the recording. Optional extra seen in two apps: drag across cells to paint a note, the first cell deciding set or clear | OPEN (hers) |
| D34 | Completed line: no overlay; at most one short flash of that line | OPEN (hers) |
| D35 | Name | OPEN |
| D36 | Two digit rows, one for answers and one for notes, so there is no mode to slip on. Conflicts with her "single row" | OPEN (hers) |
| D37 | Pause hides the grid | PROPOSED |
| D38 | After three mistakes she may retry the same puzzle or take a new one | OPEN (hers) |

Dropped: **D33, haptics.** iOS Safari has no vibration API and the hidden-switch
workaround is reported patched in iOS 26.5. Revisit only if iOS ships a supported way.

## 3. Architecture

```
crates/
  engine/    Sudoku itself. Grid, candidates, techniques, grader, brute-force solver.
             Pure. No I/O, no clock, no randomness it does not receive, no web types.
  game/      One sitting. State, commands, the reducer, settings, undo, mistakes, timer maths.
             Depends on engine and serde. Still pure.
  wasm/      The binding. Exposes `apply` and the hint call to the browser and
             derives the TypeScript types. No logic of its own.
  bankgen/   A command-line tool. Selects, grades and writes the puzzle bank.
             Depends on engine. Never shipped to the phone.
shell/       What she touches. Views, pointer handling, themes, storage, the service
             worker, the puzzle bank loader. Depends on game. See D11.
```

**The dependency rule:** `engine` ← `game` ← shell, and `engine` ← `bankgen`.
Nothing points the other way, and neither `engine` nor `game` may have a web or
browser crate in its dependency tree. Cargo enforces the direction; a gate enforces
the "no web crate" part (§7).

**Why the split earns its keep for one user:**

- Touch is the stated risk. The shell can be rewritten against the same `game` API
  and nothing else moves.
- `engine` and `game` are tested natively in milliseconds, with no browser.
- `bankgen` reuses the exact grader the hints use, so a shipped puzzle cannot need
  a step the app cannot explain.

### D11: the shell

The screen is about a hundred elements whose structure never changes. That is a
poor fit for a reactive framework and an easy fit for "build it once, then
`render(state)`".

| Option | What it is | For | Against |
| --- | --- | --- | --- |
| **A. TypeScript shell** (strawman) | `engine` and `game` compile to WebAssembly and export one `apply`. A few hundred lines of TypeScript own the page, the pointer events and the service worker | Every iOS touch workaround is documented in this language. The saved game can paint before WebAssembly has loaded. The service worker is JavaScript in any case. Rust is learned where Rust is at its best: types, enums, traits, tests | A second toolchain and a serialisation boundary. Not every line is Rust |
| B. Rust, no framework | Build the page once through `web-sys` and write `render(&State)` | All Rust. No framework version churn | `web-sys` is verbose, and its event closures are among the harder parts of Rust for a newcomer |
| C. Leptos | A Rust reactive framework | Pleasant once learned | Adds `move` closures, `'static` bounds and macro errors on day one, for a screen that does not need reactivity. Its API is still moving (0.8, with 0.9 in release candidate) |

**Decided 28 Dec 2026: option A.** B and C stay in the table as the record of what
was weighed. The Stage 0 spike is plain HTML and script, so it carries straight
into the shell.

**Where a swap would cut.** These are module boundaries, not traits. A trait is
added when a second implementation is real, or a test needs a fake.

| Seam | Today | Could become |
| --- | --- | --- |
| Where puzzles come from | A bundled bank file, read by one module | An on-device generator |
| Where state is kept | `localStorage`, behind one module | IndexedDB, a sync service |
| How a step is worded | `explain(step)` in the shell | Another language, another tone |
| What draws the screen | The shell | A different shell |

Time is not a seam: the shell passes `now_ms` inside the command.

**Rust habits that stand in for SOLID here:**

- Small types that cannot hold a wrong value: `Digit` (1–9), `Cell` (0–80),
  `Candidates` (a 9-bit set). No bare integers crossing a function boundary.
- Enums with exhaustive `match` for techniques, commands and levels, so adding a
  variant makes the compiler list every place that must change.
- Pure functions in the core; effects only at the edge.
- Errors are typed enums. No `unwrap`, `expect` or `panic` outside tests.
- No shared mutable globals.

## 4. Engine

`prior-art.md` has the survey behind this section.

**Write or adopt (D26).** `pencil-puzzles` is the closest thing found to this
engine: Rust, MIT, no dependencies, rates by hardest technique, and its steps
record which earlier steps they depend on. Against it: it was created on 5 Nov
2026, its ratings have already changed once, it covers many puzzle types and not
only Sudoku, and its public step type leaves out the cells and houses a hint must
highlight. The spike: grade our two measured grids with it, compare with
`calibration.md`, and see what a hint would get. Outcomes:

- **Adopt:** vendor a pinned copy with its notice, so its ratings cannot move under
  a shipped bank, and extend the step type.
- **Write our own:** five techniques for the first release, using its step shape as
  the model and its output as a test oracle.

Either way `game`, the binding, `bankgen` and the shell are ours, and everything
below describes what the engine must do, whoever wrote it.

**Board model.** 81 cells; each empty cell holds a candidate set. Houses and peers
are precomputed tables. A removed candidate stays removed: placing a digit must
never recompute candidates from scratch, or earlier reasoning is silently lost.

**Techniques.** Each is one function: given a board, return the first `Step` it
finds or nothing. A `Step` carries a typed technique, the cells that establish the
pattern with a role for each (the hinge and pincers of a wing, say), the houses
involved, the candidates it removes, any digit it places, and the earlier steps it
depends on. It carries no prose.

**Ladder for the first release** (covers Master and Extreme as measured in
`calibration.md`): hidden single, naked single, locked candidates, naked pair,
hidden pair. Next: triples, quads, X-Wing (level 7); then XY-Wing, Swordfish
(level 8). Chains only if they can be explained in two sentences.

**Grader.** Apply the easiest technique that finds a step, in one fixed order,
repeat until solved or stuck. The grade is the hardest technique used plus a count
of each. No weighted score: every project surveyed that used one let it push
puzzles across level lines. The grader is pinned, and the whole bank is regraded
whenever it changes.

**Hint (D14).** A single grader step is not a hint: "remove 5 from this cell" is
about candidates she may never have pencilled, changes nothing she can see, and
would be found again on the next request. So a hint is:

1. Run the grader forward from the live board until the first **placement**.
2. Keep only the earlier eliminations that placement depends on.
3. Return the placement and that short chain.

The shell words it and, while the hint is up, shows the engine's own candidates in
the cells the reasoning cites. The engine works from true candidates, never from
her pencil marks. A digit already marked wrong (red, mistakes on) is treated as an
empty cell. If the board still disagrees with the solution, there is no logical
next step and the hint says so.

**Uniqueness.** Our own brute-force solver counts solutions up to two. Used by
`bankgen` and by tests, never by a hint. The well-known `sudoku` crate is AGPL-3.0
and is read for ideas only, never added as a dependency.

**Levels as data.** A level names its allowed techniques, a required hardest
technique (the floor) and optional count ranges. Tuning a level is an edit to a
table followed by a `bankgen` run.

**Where puzzles come from (D15).** A public-domain bank of 893,916 puzzles, each
with one solution and a published rating, is the raw material. `bankgen` reads it,
checks uniqueness, regrades every candidate with our engine, and keeps those that
land inside a level's band. So the first release needs no generator at all, and
the published ratings double as a second opinion on our grader. Two cautions: some
rating bands hold only a few hundred puzzles, and these were made by a different
generator from the one she is used to, so whether they feel like hers is for her to
say. A generator of our own is a later step, built on the loop in Simon Tatham's
Solo, if the bank proves too thin or too different.

## 5. Game

**State.** The puzzle and its solution, her answers, her notes, the selected cell,
notes mode, the mistake count, hints used, elapsed time, a bounded undo stack, and
the settings in force (mistakes on or off, hints on or off).

**Commands.** `SelectCell`, `EnterDigit`, `Erase`, `ToggleNotesMode`, `Undo`,
`RequestHint`, `Restart`, `NewGame(puzzle)`, `Pause`, `Resume`. Each carries
`now_ms`. The shell turns touches into commands; nothing else changes state.
`NewGame` takes the puzzle itself, because choosing one is the shell's job.

**Rules in the reducer.**
- Mistakes on: a wrong answer is kept, shown red, and counts. The third ends the game.
- Mistakes off: nothing is compared with the solution until the grid is full and correct.
- An answer clears that digit from notes in the same row, column and box.
- Undo restores answers and notes exactly. A counted mistake stays counted.
- Restart keeps the puzzle, clears her work, resets the clock and the counts.
- Time is accumulated milliseconds, advanced by the `now_ms` of each command.

**Flows the reducer must cover.** Playing, paused (grid hidden, D37), finished
(time and best), game over after three mistakes (D38), and "no game yet".

**Puzzle choice.** The shell keeps the set of bank puzzles she has played, per
level, and picks one she has not. When a level's bank runs out it says so plainly
and the owner ships more; it never repeats silently.

**Tests are command scripts.** The recorded Extreme game from `reference-app.md`
is one: eleven answers, one mistake, counter at 1. What is stored on the phone is
a snapshot, not the script.

## 6. The screen and the touch rules

**Layout, top to bottom, inside the safe area (D22):**

| Band | Holds | Height on a 390 × 844 pt phone |
| --- | --- | --- |
| Status | Level, mistakes (when on), clock with pause, one menu button | about 44 pt |
| Grid | Square, nearly edge to edge. Cells about 41 pt | about 374 pt |
| Tools | Undo, Erase, Notes, Hint | about 60 pt |
| Digits | 1–9 in one row, keys about 41 pt wide and 64 pt or more tall | 64 pt or more |
| Slack | Mostly below the digits, clear of the home-indicator swipe zone. The exact split is tuned on her phone | whatever remains |

Restart, new game, theme and the two modes live behind the one menu button. Restart
asks once before clearing her work. Turned sideways, the app shows the same
portrait layout centred; it does not reflow.

**First paint.** `index.html` carries the background colour and an empty grid
skeleton inline, so the screen is never blank while the engine loads. Time from
launch to a usable board has a budget in the gate.

**Touch rules.** Each is checkable with the on-device panel (D25) or by eye.

1. A press is painted at `pointerdown`, in the same frame.
2. Selecting a cell acts at `pointerdown`.
3. Digit and tool keys: finger-down or lift is decided by the spike (D23). At lift,
   sliding off the key cancels, which is how the iOS keyboard forgives a slip. With
   mistakes on, a slipped digit otherwise costs a life.
4. Hit areas tile by construction: one listener per surface, position mapped to a
   cell or key, so there are no dead gaps (D24).
5. No double-tap zoom, no pinch zoom, no text selection, no text magnifier, no
   long-press menu, no tap highlight, no rubber-band scroll. The page never
   scrolls. The CSS baseline for this is taken from a published MIT project. CSS
   alone is reported not to stop the magnifier on iOS; the known fix cancels the
   default action on a second touch in quick succession. Confirmed in the spike.
6. A second finger never cancels the first.
7. Notes mode is unmistakable, and shown where her finger is: the selected cell's
   border changes with the mode, as do the digit keys and the Notes key. Her one
   lost life in the recording was a mode slip.
8. Nothing animates for longer than about 150 ms, and no animation blocks input.
9. The layout does not shift when a number changes: tabular digits, fixed cell sizes.

Anything that needs the browser's permission (copying her records to the
clipboard) is triggered at lift, because a touch `pointerdown` does not count as a
user action for that purpose.

**The on-device panel (D25).** Opened by a hidden gesture. Shows milliseconds from
`pointerdown` to the next painted frame for recent touches, the last few events,
the app version, and whether the browser has agreed to keep storage. There is no
Mac to attach a debugger from, so this is the only instrument on the real device.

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
as a cross-check, a hundred-kilobyte engineering manual. If the harness needs more
than this section to describe, it has outgrown the game.

**The harness grows with the code.** Stage 0 is a throwaway touch spike with no
gates at all. The gate script arrives with the first crate, and each check below
arrives with the thing it checks.

**The bar is set once, and every crate must opt in.** `[workspace.lints]` in the
root `Cargo.toml` holds the lint levels, and each crate carries `[lints] workspace
= true`. Cargo does not apply workspace lints to a crate that omits that line, so
the gate fails any crate without it. `unsafe` is forbidden in `engine`, `game` and
`bankgen`. Clippy runs with warnings as errors.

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
is not a reliable measurement. A TypeScript shell takes the backgammon project's
ESLint limits as they are (300 lines a file, 40 a function, complexity 10).

**Banned in non-test code.** `unwrap`, `expect`, `panic!`, `todo!`, `dbg!` and any
`#[allow]`. `clippy.toml` sets the `allow-*-in-tests` options so tests may still
use them. Console output is banned through `disallowed_methods`, since the
standard print lints do not see browser logging. A suppression must be
`#[expect(..., reason = "...")]`.

**Boundaries, armed.** A gate lists the dependency tree of `engine` and `game` and
fails if a web or browser crate appears. One canary crate breaks the rule on
purpose, and the gate proves it goes red.

**The gate script.**

| Scope | Runs |
| --- | --- |
| `fast` | format check · clippy · native tests · the boundary check · file-length check · every crate opts in to the workspace lints |
| `full` | fast · release build · download-size and launch-time budgets · bank validation · saved-game migration · browser tests · ratchet |

**The ratchet.** Three numbers that may only move one way: the test count may not
fall, the count of `#[expect]` suppressions may not rise, a size or time budget may
not be raised. The gate scripts are not edited without the owner saying so.

**Testing ladder.**

1. **Technique tests.** Each technique has a board where it fires and one where it must not.
2. **The invariant.** On thousands of random puzzles, no step ever removes the true
   digit from a cell or places a wrong one. Checked against the brute-force
   solution, so it does not depend on the techniques being right.
3. **Hint tests.** A hint always ends in a placement, the placement is correct, and
   the chain it returns is enough to justify it.
4. **Reducer scenarios.** Command scripts with the expected state, including the
   recorded game.
5. **Bank validation.** Every shipped puzzle has one solution, sits inside its
   level's band, and is solved by the engine without getting stuck. Our grade is
   compared with the public bank's published rating; a puzzle where the two
   disagree badly is read, not shipped.
6. **Saved-game migration.** One saved file per schema version is committed, and
   the current build must load every one of them.
7. **Browser tests.** A whole game by taps and an offline launch, in Chromium.
   One layout check in WebKit. These catch regressions; they do not prove touch
   feel or Home Screen behaviour.
8. **Her phone.** The only real judge of feel. The on-device panel plus a short
   checklist per release.

Now and then, outside the gate: mutation testing on `engine`, to see whether the
tests would notice a broken technique.

**Agent instructions.** `CLAUDE.md` stays short: reading order, the rules that bite,
the narrow mid-work loop, and the pinned versions of anything whose API has changed
recently. Rust concepts new to the owner go in `docs/concepts/`, one note per idea,
not in code comments. Comments say why, never what.

## 8. Storage, offline and updates

**Saving.**
- Three keys: the game in progress, her records, her settings. A bad migration of
  one cannot take the others.
- The game is written after every command. The undo stack is capped so that write
  stays small.
- Elapsed time is flushed when the app is hidden, so a silent kill by iOS does not
  lose the running stretch.
- Before a migration, the old value is copied to a backup key.
- Her records can be copied out as text from the menu.
- The app asks the browser to keep its storage. WebKit's stated policy favours
  Home Screen web apps; the panel shows what her phone actually answered.

**Offline.** A service worker caches the app, the engine and the bank on first load.

**Updates (D19).** iOS usually resumes a Home Screen app instead of launching it,
so "at next launch" is not an event to rely on.

- A new version never takes over by itself. It installs and waits to be told.
- A new version's files are fetched past the browser cache, so a stale copy cannot
  be stored under the new version's name.
- Each time the app becomes visible, and at most every five minutes, it asks the
  service worker to check for a new version.
- If a new version is already waiting when she comes back, the app reloads into it
  before she touches anything. State is saved per command, so nothing is lost.
- A version that arrives while she is playing waits until the next time she leaves and returns.
- If the engine fails to load after a bad deploy, a plain-HTML screen says so and
  offers a reload. Her saved game is untouched.
- The version is shown in the menu.

**Hosting.** Static files on Vercel. `vercel.json` sets the content type for
`.wasm` explicitly and stops the service worker file being cached.

## 9. Staging

| Stage | She gets | Needs |
| --- | --- | --- |
| 0 | A throwaway page on her phone: a grid, a digit row, nothing else | One day. No Rust, no gates. Settles D23, the zoom and scroll suppression, the layout split, and the touch-to-paint number |
| 1 | A playable grid: answers, notes, undo, erase, both themes, one hard-coded puzzle | `game`, the screen, the touch rules, the gate script, the on-device panel |
| 2 | Master and Extreme, both mistake modes, timer, restart, saves and resumes, offline, updates | The D26 spike, then the `engine` ladder to pairs, `bankgen` selecting from the public bank, storage, service worker |
| 3 | Hints that explain the next step | The hint chain and wording for five techniques |
| 4 | Level 7, then level 8 | More techniques, each with wording; more sample grids to calibrate |
| 5 | Whatever she asks for | The Telegram group |

**The Stage 0 spike** puts two variants behind a switch (digits commit at
finger-down, digits commit at lift) and she picks. If the owner films her phone in
slow motion, the reference app beside the spike, frames from touch to paint can be
counted for both.

## 10. Known unknowns

- Whether CSS alone suppresses double-tap and pinch zoom in a Home Screen app on her iOS version.
- How long the engine takes to load on a cold start, and so how much the first-paint skeleton matters.
- How rare level 8 puzzles are, and so how long `bankgen` runs.
- Whether one sample per level misreads where Master and Extreme sit.
- Whether removing the Home Screen icon wipes her saved data.
- Whether `unsafe` can be forbidden in a crate that uses the WebAssembly binding macros.
- Whether the owner has an iPhone or a Mac to test on between her sessions.
- The exact safe-area size on an iPhone 17 in Home Screen mode, measured in the spike; the layout table in §6 uses 390 × 844 pt as a stand-in.

## 11. What the cold review changed

Reviewed 28 Dec 2026 by a fresh agent given the five documents, the deliverable and
the owner's concerns, and told to attack the design.

**Taken.**

| Finding | Change |
| --- | --- |
| A single grader step is not a hint | D14 and §4: a hint is the next placement plus its justifying chain |
| "Applied at next launch" is not an event on iOS | D19 and §8: check on becoming visible; reload into a waiting version before she touches anything |
| Leptos is the weakest fit | D11 reopened with a TypeScript shell as the strawman |
| Finger-down and long-press cannot both hold on one key | D23 reopened; settled by the spike |
| Touch had no instrument | D25: the on-device panel |
| Five lint claims were wrong | §7 rewritten: per-crate opt-in, thresholds in `clippy.toml`, cognitive complexity dropped, test exemptions, console ban through `disallowed_methods` |
| Haptics are probably dead on current iOS | D33 dropped |
| WebKit browser tests prove less than claimed | Ladder step 7: Chromium for behaviour, WebKit for one layout check |
| Save details | D18: three keys, capped undo, flush on hide, backup before migrating, golden saved files |
| Five seams contradicted "add a seam when it is real" | §3: module boundaries, not traits; time passed in the command; `NewGame(puzzle)` |
| Staging built gates before anyone touched anything | Stage 0 is now a one-day touch spike; the harness grows with the code |
| Missing pieces | First-paint skeleton, launch budget, recovery screen, puzzle choice without repeats, records export, pause and end flows, explicit `.wasm` header, pinned versions in the agent file |
| The `sudoku` crate is AGPL-3.0 | Confirmed on crates.io. Never a dependency; our own brute-force solver |

**Turned down.**

| Suggestion | Why not |
| --- | --- |
| Cut the canary and the gate self-test | One boundary rule, one canary. It is cheap, and "a rule nobody has seen red does not exist" is the owner's own standard |
| Cut the ratchet | The owner asked for ratchets. Kept to three numbers |
| Replace the test-count floor with mutation testing | The floor stops tests being deleted, which is a different job. Mutation testing is added as an occasional check, not a gate |
| Put all slack below the digit row | Most of it, not all. The split is tuned on her phone |
