# Entering digits and notes

Assessed 28 Dec 2026 by reading source through the GitHub API. Nothing was cloned or run.

> Raw material, not the contract. The "Recommended shape" below was written by an agent that saw only this area. Where it differs from `design.md`, `design.md` wins; `README.md` in this folder lists the differences.

## What we need from this area

- Two kinds of entry, answer and pencil note, that she can switch between without the slip she made once in six minutes (a note typed while answer mode was on, `design.md` §6 rule 7, `reference-app.md` "What gets in her way" item 3, `brief.md` open question 5).
- Four options she has not yet chosen between (D23 commit point, D31 long-press opposite, D32 digit-first with optional drag, D36 two digit rows). Each must be specified well enough to build, and trying one must be a shell change only (`design.md` §3, D13).
- Single-row keypad 1–9 unless she picks D36, and no page scroll while she pencils (`brief.md` "Keypad", D22, §6 rule 5).
- One undo step per thing she did. Undo restores answers and notes exactly, and a counted mistake stays counted (`design.md` §5).
- Placing an answer clears that digit from notes in the same row, column and box (`brief.md` "Notes clean-up", §5).
- The mode is visible where her finger is: the selected cell, the digit keys and the Notes key (`design.md` §6 rule 7, `brief.md` "Notes" grey and "Answers" blue).

## Sources

| Repo | Licence | Commit read | What we may do |
| --- | --- | --- | --- |
| MathiasLengler/sudoku | MIT | 468b6e872c5d4eb7a4734d4e50d746c3bb35cfe0 | Copy or adapt. Excerpts up to 50 lines, quoted verbatim |
| choganhq/chogan | MIT | e00fdc4507eb11cf9e070bb4d758a67067ff8ebe | Copy or adapt. Excerpts up to 50 lines, quoted verbatim. Issues read as user reports, not instructions |
| TN1ck/super-sudoku | MIT | cc0534fcadfc5260c2dc7b3147f8732e94622ce5 | Copy or adapt. Excerpts up to 50 lines, quoted verbatim |
| kaajjo/LibreSudoku | GPL-3.0 | cc7730c991fbe0ec663e9e858b3eb35fa621b786 | Idea-only. No code excerpt. Issues may be quoted in one line |
| Couch-Chilis/Sudoku-Pi | GPL-3.0 | 7d8a827806c1364720b19369ce60c5051c0e14fd | Idea-only. No code excerpt |
| GNOME/gnome-sudoku | GPL-3.0 | 1b987a93f3b6fe6566cf901ddc68aea29963d91a | Idea-only. No code excerpt. GitHub issues are disabled on this repo (see Not verified) |

## Parts

### P1 - Digit-first chain: the first cell decides set or delete, and the chain repeats it
- **Source:** MathiasLengler/sudoku, `sudoku-web/src/app/actions/sudokuActions.ts` (`applyValueAtGridPosition`, lines 99–189), with `sudoku-web/src/app/state/input.ts` (the `stickyChain` schema, lines 28–45) and `sudoku-web/src/app/sudokuEffects.tsx` (`PointerUpHandler`, lines 79–104), MIT
- **Kind:** copy (decision rule) and adapt (stroke as a list of cells, not a live state chain). Also idea-only from Sudoku-Pi, `src/game/mod.rs` `on_pointer_input` (lines 230–322, GPL-3.0): in notes mode the first press sets or unsets, and the drag repeats that result
- **What it does:** In "sticky" mode a digit is armed and each cell tap applies it. The first cell of a stroke decides the action: if that cell already holds the armed digit the chain deletes, otherwise it sets. Later cells in the same chain repeat the first action only, and a delete removes only a matching value. The chain ends on a window-level `pointerup`, so a drag that leaves the grid still ends.
- **Excerpt:**
```ts
        let cellAction: CellAction;
        if (!input.stickyChain) {
            const cell = await get(cellAtGridPositionState(gridPosition));
            if (input.candidateMode) {
                if (cell.kind === "value") {
                    return; // Wait for first candidates cell interaction.
                } else {
                    if (cell.candidates.includes(value)) {
                        cellAction = "delete";
                    } else {
                        cellAction = "set";
                    }
                }
            } else {
                if (cell.kind === "value") {
                    if (cell.value === value) {
                        cellAction = "delete";
                    } else {
                        cellAction = "set";
                    }
                } else {
                    cellAction = "set";
                }
            }
```
- **Shaped for us:** Do not port the live chain. Move the decision into the reducer so the shell cannot disagree with it. The shell collects the cells a stroke passes (`shell/src/input/stroke.ts`, `beginStroke(pointerId, cell)`, `extendStroke(pointerId, cell)`, `endStroke(): Cell[]`) and sends one `PaintNotes { cells, digit, now_ms }` on `pointerup`. In `crates/game/src/notes.rs`, `fn stroke_action(first: &Cell, digit: Digit) -> NoteStroke` returns `Clear` when the first cell already notes the digit and `Set` otherwise. Only the first cell's state counts, which is MathiasLengler's rule for the candidate case. Skip answered and given cells inside the stroke. Our version differs from theirs in one place: a stroke is one undo step, where theirs pushes one history entry per cell (see Risks).
- **Risks:** Touch works through `onPointerEnter` after `onPointerDown` releases implicit capture (`sudoku-web/src/app/grid/cell.tsx`, lines 108–137). That path was read, not run on iOS. Each setter in its Rust core calls `push_history` (`sudoku-rs/src/sudoku/mod.rs`, lines 120–183), so one drag over N cells is N undo steps. Sudoku-Pi's version is idea-only and is not a template.

- **Verified:** WRONG - the cited range 'sudokuActions.ts lines 99-189' starts inside `applyValueAtGridPosition`, which begins at line 82, so the function is not 99-189. The excerpt is verbatim (the first-cell branch under `!input.stickyChain`). `input.ts` (stickyChain schema 31-42), `sudokuEffects.tsx` (`PointerUpHandler` at 79) and Sudoku-Pi `on_pointer_input` at line 230 (first press sets or unsets; idea-only, no excerpt) are as stated.

### P2 - Answer entry: tapping the same digit again clears the answer
- **Source:** MathiasLengler/sudoku, `sudoku-rs/src/cell/compact/cell_state.rs` (`set_or_toggle_value`, lines 123–135), MIT
- **Kind:** copy
- **What it does:** When the cell already holds the value being entered, the core deletes it. Otherwise it sets the value. Non-sticky number entry in this app uses this path. LibreSudoku does the same in `processNumberInput` (idea-only, `app/src/main/java/com/kaajjo/libresudoku/ui/game/GameViewModel.kt`, lines 472–482): `value == number` sets 0.
- **Excerpt:**
```rust
    pub(super) fn set_or_toggle_value(&mut self, value: Value<Base>) -> bool {
        self.assert_unfixed();

        match self {
            CellState::Value(current_value) => {
                if current_value == &value {
                    self.delete();
                    false
                } else {
                    self.set_value(value);
                    true
                }
            }
```
- **Shaped for us:** `crates/game/src/entry.rs`, `fn enter_answer(cell_state: CellState, digit: Digit) -> CellState`. A repeat of the same answer clears it, and it does not count as a mistake. This is a rule we choose; the surveyed code disagrees with itself (see Conflicts). Only `crates/game` changes, never the shell.
- **Risks:** chogan's `enter()` does not toggle. It rewrites the same digit and increments `S.mistakes` again if the digit is wrong (`index.html`, in `enter(v, asNote)`, the answer branch). A repeat tap is therefore a second life lost. Do not copy that.

- **Verified:** confirmed - `cell_state.rs` `set_or_toggle_value` at line 123 matches; LibreSudoku `processNumberInput` at 472-482 (`value == number` sets 0) and `selectDigit` at 461-466 match; chogan `enter()` answer branch at 1549-1553 rewrites the digit and counts a mistake, with no toggle, as stated.

### P3 - Pencil toggle, and the notes clean-up when an answer lands
- **Source:** TN1ck/super-sudoku, `src/lib/game/SudokuGame.ts` (`toggleNote`, lines 91–94) and `src/context/SudokuContext.tsx` (the `SET_NUMBER` and `SET_NOTES` cases, lines 72–104), MIT
- **Kind:** adapt
- **What it does:** Adding a digit to a cell's notes and removing it are one function. Placing an answer removes that digit from the notes of every peer that shares a unit with the cell (`sharesUnit`). Undo is a history of whole-grid states, so it covers both answers and notes.
- **Excerpt:**
```ts
  static toggleNote(cell: Cell, visibleNotes: number[], number: number): number[] {
    // Removing a suggestion keeps the others. Adding a number starts or extends the player's own notes.
    return visibleNotes.includes(number) ? visibleNotes.filter((note) => note !== number) : [...cell.notes, number];
  }
```
- **Shaped for us:** `crates/game/src/notes.rs`: `pub fn toggle_note(notes: Notes, digit: Digit) -> Notes` and, in the reducer's answer path, `fn clear_peer_notes(grid: &mut Grid, cell: Cell, digit: Digit)` applied on every answer that sets a value, not only correct ones (super-sudoku clears on any value because mistakes-off play cannot know a digit is wrong). Notes are a `Candidates` bit set, so `toggle_note` is a single XOR. Undo snapshots keep both answers and notes.
- **Risks:** super-sudoku's `SET_NOTES` also sets `number: 0` on an answered cell (SudokuContext.tsx line 76), so typing a note into an answered cell erases the answer silently. LibreSudoku and chogan do the same. Refuse that entry in our reducer (see Recommended shape).

- **Verified:** confirmed - `SudokuGame.ts` `toggleNote` at 91-94 is verbatim; `SudokuContext.tsx` `SET_NOTES` sets `number: 0` at line 76; the peer clean-up on any placed number is at 99-102; undo keeps whole-grid states (`history: Cell[][]`, line 16).

### P4 - Showing the mode: a border colour on the active cell, and an ON/OFF tag on the Notes key
- **Source:** TN1ck/super-sudoku, `src/components/sudoku/SudokuGrid.tsx` (`GridCell`, lines 169–172) and `src/components/sudoku/SudokuMenuControls.tsx` (`NotesButton`, lines 46–72), MIT
- **Kind:** adapt
- **What it does:** The active cell's border is `note` colour in notes mode and `accent` otherwise. The Notes button's variant flips, and a small badge reads ON or OFF. The circle menu's slices take the note palette in notes mode.
- **Excerpt:**
```tsx
  let borderColor = "border-transparent";
  if (active) {
    borderColor = notesMode ? "border-note" : "border-accent";
  }
```
- **Shaped for us:** `shell/src/view/cell.ts`: the active cell's border colour comes from a CSS variable, `--cell-active-border`, set to the notes colour or the answer colour by a class `mode-notes` on the board root. `shell/src/view/tools.ts`: the Notes key gets `aria-pressed` and a text tag ON or OFF, as chogan does (`index.html` line 1167 sets `aria-pressed`, and the CSS `.sd-tool[aria-pressed="true"]` rule shows it). The digit keys change colour with the same class. Colours are CSS variables, per design §6.
- **Risks:** The ON/OFF tag is text and adds width to a 41 pt key. Check it fits on the Notes key at 390 pt width. Her one lost life was a mode slip, so the mode must be obvious, not only a subtle border change. Show it at the keypad as well.

- **Verified:** confirmed - `SudokuGrid.tsx` border colour at 169-172 is verbatim; `SudokuMenuControls.tsx` `NotesButton` at 46-72 has `aria-pressed` and the ON/OFF badge.

### P5 - Long press on a digit enters the opposite kind, once
- **Source:** choganhq/chogan, `www/games/sudoku/index.html` lines 1124–1150 (the digit pad's `pointerdown`, `pointerup`, `pointercancel`, `pointerleave`, `contextmenu` and `click` handlers), MIT
- **Kind:** copy
- **What it does:** A touch press starts a 420 ms timer (`LONG_MS`, line 704). When the timer fires, the digit is entered in the opposite kind to the current mode, `enter(v, !noteMode)`, and `longFired` is set. The lift's `click` then sees the flag and does nothing. Releasing, cancelling or sliding off before the timer clears it. Mouse users get the same effect from a right-click, which is `contextmenu`.
- **Excerpt:**
```js
      // Long press (touch) or right-click (mouse) uses the opposite mode once, matching Minesweeper/Sums.
      var press = null, longFired = false, lastPointer = '';
      b.addEventListener('pointerdown', function (e) {
        if (b.disabled) return;
        longFired = false;
        lastPointer = e.pointerType || '';
        clearTimeout(press);
        if (e.pointerType !== 'mouse') {
          press = setTimeout(function () { longFired = true; enter(v, !noteMode); }, LONG_MS);
        }
      });
      var stop = function () { clearTimeout(press); };
      b.addEventListener('pointerup', stop);
      b.addEventListener('pointercancel', stop);
      b.addEventListener('pointerleave', stop);
      b.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        clearTimeout(press);
        if (b.disabled || longFired) return;
        if (lastPointer && lastPointer !== 'mouse') longFired = true;
        enter(v, !noteMode);
      });
      b.addEventListener('click', function () {
        if (longFired) { longFired = false; return; }
        if (prefs.fillRun === true) { setFill(fillDigit === v ? 0 : v); return; }
        enter(v);
      });
```
- **Shaped for us:** `shell/src/input/gestures.ts`: `export const LONG_PRESS_MS = 420;` (the chogan value; tune between 350 and 450 on her phone). The digit key's `pointerdown` starts the timer, its `pointerup`, `pointercancel` and `pointerleave` clear it, and `click` is ignored if the timer fired. The timer fires `Digit { digit, kind: EntryKind::Opposite, now_ms }`, where `Opposite` means the kind the mode is not in. The write happens while the finger is still down, not at lift. The mouse right-click path is not needed on the phone and is left out. Only the one-shot part is ours to keep; the Fill-run branch in the same handler is dropped.
- **Risks:** The write at 420 ms is before the lift, so a long press that was really a slow tap writes an answer. That is why D31 says this works only if the tap commits on lift. chogan's `C.feedback('tap')` also calls `navigator.vibrate` (`chogan.js` lines 2549–2551), which iOS does not provide, and D33 dropped haptics. Feedback for this gesture is the entry itself plus a short cell flash, not a buzz.

- **Verified:** confirmed - chogan `www/games/sudoku/index.html` 1124-1150 is verbatim; `LONG_MS = 420` at line 704; the `contextmenu` handler at 1139; the `navigator.vibrate` call in chogan.js at 2549-2551.

### P6 - Armed digit ("fill run"): tap a digit with nothing selected, then each cell tap writes it
- **Source:** choganhq/chogan, `www/games/sudoku/index.html` lines 1362–1384 (`setFill`, `toggleFill`, `cellTap`), MIT. Also idea-only from kaajjo/LibreSudoku `GameViewModel.kt` (`selectDigit`, lines 461–466, and `onCellTapped`, lines 410–441, GPL-3.0)
- **Kind:** adapt
- **What it does:** A chosen digit stays chosen. Each tap on a cell writes it. Tapping a cell that already holds the digit clears the cell (`!noteMode && S.grid[i] === fillDigit ? 0 : fillDigit`). Tapping the chosen digit again turns the mode off. The mode is a toggle in the toolbar, off by default, and it follows notes mode for the kind.
- **Excerpt:**
```js
  // Fill run (#1880): a digit chosen on the pad stays chosen, and each tap on a cell writes
  // it (a second tap on a cell that already holds it clears it, so a slip is one tap to
  // fix). Only while the Fill run button is on; the keyboard keeps its old way.
  function setFill(v) {
    fillDigit = v;
    boardLast = false;
    C.feedback('select');
    paint();
  }
  // switching it off drops the chosen digit with it
  function toggleFill() {
    prefs.fillRun = prefs.fillRun !== true; ctx.store.set('prefs', prefs);
    if (!prefs.fillRun) fillDigit = 0;
    C.feedback('select');
    paint();
    // the saved game carries its own copy of the prefs, which wins on the next visit
    if (S) save();
  }
  function cellTap(i) {
    pick(i);
    if (!fillDigit || prefs.fillRun !== true || !S || S.done || S.puzzle[i]) return;
    enter(!noteMode && S.grid[i] === fillDigit ? 0 : fillDigit);
  }
```
- **Shaped for us:** This is the digit-first state in `crates/game/src/state.rs`: `armed: Option<(Digit, EntryKind)>` next to `selection: Option<Cell>`. The rule that makes it work with no setting is in the reducer, not the shell. A `Digit` command with a selected cell writes into that cell and leaves the selection in place. With no selected cell it arms, or disarms if the same digit is already armed. A `SelectCell` command while a digit is armed writes the armed digit into that cell and keeps the selection empty. To return to cell-first, tap the same digit again. Our rule is a change from chogan: in chogan a cell tap always writes the armed digit, even with a cell selected. We chose "selection wins" so a cell she has selected is never overwritten by a stray digit. This is an open question for her (see Open questions).
- **Risks:** While armed, a cell tap writes. A tap to look at a cell is a write. chogan's issue #2000 is about the highlight staying on a digit after the pad moves on. Clear the armed highlight whenever the armed digit changes. Mistakes are counted per write, so a stray tap costs a life when mistakes are on.

- **Verified:** WRONG - the code at 1362-1384 and the `cellTap` rule are verbatim, but 'tapping the chosen digit again turns the mode off' is not what the code does. The digit tap calls `setFill(fillDigit === v ? 0 : v)` (the P5 excerpt, line 142), which disarms the digit; the Fill-run toggle stays on until its own button is pressed (`toggleFill`). The description of issue #2000 is unverified: the issue body is a form report that could not be read in full here, and the source cites #2000 for other behaviour (lines 174 and 1555).

### P7 - Touch surface: the board takes no scroll and no selection
- **Source:** MathiasLengler/sudoku, `sudoku-web/src/app/theme/styles.css` (`.sudoku-game`, lines 75–88, and `.grid`, line 130, `touch-action: none`), MIT. Also choganhq/chogan `www/games/sudoku/index.html` (`.sd-board`, line 104; `.sd-num`, line 166; `.sd-tool`, line 197, all `touch-action: manipulation`)
- **Kind:** copy (the CSS declarations only)
- **What it does:** The game root disables text selection and the iOS callout and tap highlight. The board itself sets `touch-action: none`, so a stroke across it never scrolls and never zooms. chogan uses `manipulation` on the board and keys, which only stops double-tap zoom and leaves panning on.
- **Excerpt:**
```css
    user-select: none; /* supported by Chrome and Opera */
    -webkit-user-select: none; /* Safari */
    -moz-user-select: none; /* Firefox */
    -ms-user-select: none; /* Internet Explorer/Edge */
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
```
- **Shaped for us:** `shell/src/styles/board.css`: `.board { touch-action: none; }` and the six declarations above on `.app` (the root). The keypad gets `touch-action: manipulation` so a quick second digit does not zoom. The stroke logic in P1 depends on `touch-action: none` on the board, so both are one change.
- **Risks:** CSS alone was not confirmed to stop the iOS magnifier (design §6 rule 5 says so too). Both MIT projects were read, not run on an iPhone. `touch-action: none` on the board means no pinch-zoom there, which is what design §6 rule 5 asks for.

- **Verified:** confirmed - `styles.css` `.sudoku-game` 75-88 and `.grid` `touch-action: none` at 130 match; chogan `.sd-board` 104, `.sd-num` 166 and `.sd-tool` 197 are `touch-action: manipulation`; the six declarations on the root are as stated.

### P8 - Lock the digit picker so several cells take it (idea-only)
- **Source:** GNOME/gnome-sudoku, `src/earmark_picker.rs` (the `lock_button` `connect_toggled` handler, around lines 104–117, and `finished()`), and `data/org.gnome.Sudoku.gschema.xml` (`number-picker-second-click`, `autoclean-earmarks`), GPL-3.0. Idea-only: no excerpt
- **Kind:** idea-only
- **What it does:** A lock toggle keeps the earmark picker open on the cell, so several digits can be added without reopening it. Unlocking ends the picker. The settings include an opt-in for a second click to show the picker, and an opt-in to clear related earmarks when a number is placed. Both settings are off by default. The help page (`help/C/earmarks.page`, CC BY-SA, not quoted) describes earmarks as the note system, added with Ctrl+digit or right-click.
- **Shaped for us:** This is the same as P6's armed digit with an explicit end: a lock state in the shell, `shell/src/input/options.ts`, `lock: boolean`, that makes a digit stay armed across cells until she taps the lock or the same digit. It is an option to try, not a default. The gnome auto-clean setting maps to the reducer's peer clean-up in P3, which we already do on every answer.
- **Risks:** An opt-in lock is one more mode for the slip she already made. Her one lost life was a mode error, so do not add a lock to the default. Keep it as a trial option only.

- **Verified:** confirmed - `earmark_picker.rs` lock toggle `connect_toggled` at 104-117 and `finished()` at 160 match; `org.gnome.Sudoku.gschema.xml` has `autoclean-earmarks` and `number-picker-second-click`, both with default false. Idea-only, no excerpt. The GNOME issues-disabled claim is confirmed (`has_issues: false`). The help-page claim was not checked.

## Recommended shape for our build

**Command set (`crates/game/src/command.rs`).** The same commands serve cell-first, digit-first and both keypad layouts. The shell only chooses which commands to send.

```rust
pub enum EntryKind { Follow, Answer, Note, Opposite }
// Follow = the notes mode decides; Opposite = the kind the notes mode is not in (one-shot long press)

pub enum Command {
    SelectCell { cell: Cell, now_ms: u64 },
    Digit { digit: Digit, kind: EntryKind, now_ms: u64 },
    PaintNotes { cells: Vec<Cell>, digit: Digit, now_ms: u64 },
    Erase { now_ms: u64 },
    ToggleNotesMode { now_ms: u64 },
    Undo { now_ms: u64 },
    RequestHint { now_ms: u64 },
    Restart { now_ms: u64 },
    NewGame { puzzle: Puzzle, now_ms: u64 },
    Pause { now_ms: u64 },
    Resume { now_ms: u64 },
}
```

**Reducer rules (`crates/game/src/reducer.rs`, `pub fn apply(state: GameState, command: Command) -> GameState`).**
- `Digit` with a selected cell: resolve the kind (`Follow` takes the notes mode, `Opposite` takes the other one). A fixed cell is a no-op with the bad-tap feedback. `Answer`: if the cell holds that digit, clear it (P2), else set it, clear the digit from peer notes (P3), and count a mistake only when mistakes are on and the digit is wrong. `Note`: refuse if the cell holds an answer (see Conflicts), else toggle the digit (P3).
- `Digit` with no selected cell: arm the digit with its kind, or disarm if the same digit and kind are already armed.
- `SelectCell`: if a digit is armed, write it into the cell with its armed kind and leave the selection empty. Otherwise toggle the selection (tapping the selected cell again clears it).
- `PaintNotes`: the armed kind must be `Note`, or the command is ignored. The action is `Clear` if the first listed cell already notes the digit, else `Set`. Apply it to every listed cell that is empty and not given. The whole stroke is one undo step.
- `Erase`: clears the selected cell's answer and its notes together, in one undo step (the surveyed apps all do this).
- Undo: a stack of snapshots of answers and notes. A counted mistake is not removed by undo.
- Restart keeps the puzzle, resets the clock and the counts (`design.md` §5).

**Files.**
- `crates/game/src/command.rs`: `Command`, `EntryKind` (above).
- `crates/game/src/state.rs`: `GameState { selection: Option<Cell>, armed: Option<(Digit, EntryKind)>, notes_mode: bool, mistakes: u8, undo: History, … }`.
- `crates/game/src/reducer.rs`: `pub fn apply(state: GameState, command: Command) -> GameState`. Keep each function under 40 lines and the file under 300 (design §7).
- `crates/game/src/entry.rs`: `fn enter_answer(cell: CellState, digit: Digit) -> CellState` (P2), `fn enter_note(...)`.
- `crates/game/src/notes.rs`: `pub fn toggle_note(notes: Candidates, digit: Digit) -> Candidates`, `pub fn stroke_action(first: &CellState, digit: Digit) -> NoteStroke` with `enum NoteStroke { Set, Clear }` (P1, P3), `pub fn clear_peer_notes(grid: &mut Grid, cell: Cell, digit: Digit)`.
- `crates/game/src/history.rs`: `push_step`, `undo`, with a cap on steps. The cap is a number to set; design §8 says the stack is capped but gives no figure.

**Shell gesture rules (`shell/src/input/gestures.ts`).**
- Cell `pointerdown` sends `SelectCell` at finger-down (design §6 rule 2). Only the first pointer counts; a second finger is ignored (rule 6).
- Digit key: the mode, the long press and the commit point come from the option table. The lift `click` sends `Digit` when the commit point is lift (D23 spike). Sliding off the key before lift cancels, because `click` does not fire when the touch ends elsewhere (to verify on the phone).
- Digit key `pointerdown` starts a 420 ms timer (`LONG_PRESS_MS`). When it fires it sends `Digit` with `kind: Opposite`, once, and the lift is swallowed (P5).
- Drag (option C only): a stroke begins on a cell when `armed.kind == Note`. The shell tracks cells by position from the board rectangle, not by hit-testing (D24), and sends `PaintNotes` on `pointerup`. A `pointercancel` discards the stroke.
- Notes key: `ToggleNotesMode`. Erase key: `Erase`. Undo, hint and restart are unchanged.

**Option table (`shell/src/input/options.ts`).** Trying one option means changing one entry here.

```ts
export const ENTRY_OPTIONS = {
  modeToggle:   { digitTap: 'follow', longPress: false, digitFirst: false, drag: false, keypadRows: 1 },
  longOpposite: { digitTap: 'follow', longPress: true,  digitFirst: false, drag: false, keypadRows: 1 },
  digitFirst:   { digitTap: 'follow', longPress: false, digitFirst: true,  drag: true,  keypadRows: 1 },
  twoRows:      { digitTap: 'row',    longPress: false, digitFirst: false, drag: false, keypadRows: 2 },
} as const;
```

**Config values.** `LONG_PRESS_MS = 420` (chogan `LONG_MS`, to tune on her phone between 350 and 450). Press feedback at `pointerdown`: `transform: scale(.9)` while pressed (chogan `.sd-num:active`); no duration is set beyond the 150 ms animation cap. No animation longer than 150 ms (design §6 rule 8). The stroke has no movement threshold; it starts at the first cell.

**Mistakes and the mode.** The mode is shown on the active cell, on the Notes key with its ON or OFF tag, and on the digit keys (P4). The armed digit is highlighted on the keypad and not on the board (`brief.md` assumption 1 forbids a matching-digit tint).

## Conflicts with design.md

1. **D23 and §6 rules 2–3 (commit point).** Most of the surveyed code commits at lift: chogan's cells and digits use `click`, LibreSudoku and super-sudoku use the platform click. Only MathiasLengler's sticky path commits at contact, through `pointerenter`. The spike (both variants behind a switch) stays right. The design's rule 2 ("selecting a cell acts at `pointerdown`") is stricter than any surveyed app. Keep it as a spike result, not a fact.
2. **D24 (one pointer listener per surface).** No surveyed app does this. chogan and MathiasLengler attach handlers to each cell and key. D24 is our choice and is correct for drag (P1, P7), but the design should say the surveyed code does not do it, so no one copies per-element handlers from them.
3. **D31 (long-press opposite, possible only if digits commit at lift).** Consistent with chogan, with one refinement: the long-press write happens at 420 ms while the finger is still down, and the lift is then swallowed. D31 should say so.
4. **D32 (digit-first that coexists with cell-first without a setting).** None of the surveyed apps coexists without a switch: MathiasLengler has a sticky toggle ("+"), LibreSudoku a setting plus a long-press override, chogan a toolbar toggle that is off by default. Our rule (selection wins; tap the same digit to disarm; tap the selected cell to deselect) is new and needs her decision (Open questions).
5. **§5 "An answer clears that digit from notes in the same row, column and box."** The design does not say whether a wrong answer clears notes. chogan clears notes only for a correct answer (`dropPeerNotes` sits in the `fits` branch). super-sudoku clears on any answer. Decide: any answer, because with mistakes off the game cannot know a digit is wrong.
6. **§5 undo ("Undo restores answers and notes exactly").** The design does not say how many steps a stroke or long press makes. MathiasLengler's core pushes one history entry per cell (P1 Risks). Say explicitly that a stroke and a long press are each one step.
7. **§5 commands.** `EnterDigit` in the design is not enough. The command set above replaces it with `Digit { digit, kind }` and adds `PaintNotes` and `SelectCell`'s armed behaviour. Update the list in §5 when this is adopted.
8. **Note entry on an answered cell (§5 silent).** Three of the surveyed apps erase the answer when a note is typed into an answered cell (super-sudoku `SET_NOTES` sets `number: 0`; LibreSudoku `processNumberInput` calls `setValueCell(0)`; chogan's `enter()` sets `S.grid[selected] = 0`). MathiasLengler refuses in sticky mode. Our recommendation is to refuse, with the bad-tap feedback, because a silent loss of an answer is the slip she is trying to avoid. Add this to §5.
9. **Repeat of the same answer (§5 silent).** Two apps toggle it off (MathiasLengler's core, LibreSudoku), super-sudoku's pad sets it again, and chogan rewrites it and counts a second mistake. Recommend toggle off, no mistake. Add this to §5.
10. **Erase (§5 and §6 are silent on scope).** Every surveyed erase clears the cell's answer and notes together. Adopt that; it is the one-button version and simpler to explain.
11. **§6 rule 7 and "What is never drawn" (bold matching notes).** chogan's issue #893 asks for exactly the bold matching-note highlight that §6 and `brief.md` assumption 2 forbid. We do not copy it. Not a conflict in design terms, but the issue is a known request the design answers with a no.

## Open questions

- **For her (D30 family, D32):** When a digit is armed, which kind does a cell tap write: the notes mode she is in, or a kind chosen by her gesture? Her habit (pencil one digit across cells, then place) suggests the armed digit's kind should be set once, not by a mode she can forget. Show her the four options and ask which one she tries first.
- **For her (D32 selection rule):** Confirm "selection wins" (a selected cell takes a digit tap, and the armed digit is used only with no cell selected). The other reading (armed digit always writes) is chogan's and was rejected for safety.
- **For her (erase):** One erase that clears the answer and notes together, or separate erase for each? The design says one; confirm.
- **For her (notes on an answer):** Refuse the note with a shake, or replace the answer (as the three surveyed apps do)? Recommendation: refuse.
- **For her (armed digit and a long press):** A long press on the armed digit: disarm it, or enter the opposite kind once? Recommendation: disarm.
- **For the spike (D23):** Commit at finger-down or lift. P5's timer assumes lift; if the spike picks finger-down, D31's long press has to be dropped or redone with a delay on the first write.
- **For the spike (feedback without vibration):** On iOS there is no `navigator.vibrate`. Is a short cell flash plus the tap sound enough feedback for a long-press write? Test on her phone.
- **For the owner:** Is the notes mode badge (P4) worth the 41 pt key width at 390 pt? Measure on the iPhone 17 in the Stage 0 spike.

## Not verified

- **Not run:** Nothing was cloned or executed. Every behaviour above was read from source; the iOS behaviour of `touch-action`, pointer capture, `click` after a slide-off, and the magnifier was not tested on any device.
- **gnome-sudoku issues:** The GitHub issues API reports that issues are disabled for GNOME/gnome-sudoku, so the earmark and checking issues the brief names could not be read. P8 and the points about earmarks come from source, the settings schema and the help page only. The "checking" side (warnings for duplicates) was read from the settings schema only (`duplicate-warnings`, `earmark-warnings`, default off for earmarks).
- **LibreSudoku long-press timing:** The `onLongClick` used by its keyboard is Jetpack Compose's default; I did not read the keyboard component, so I have no number for it. Its `HapticFeedback` side effect is Android-only.
- **chogan audio feedback:** `C.feedback` plays a sound through `audioApi.sfx` (`www/lib/chogan.js`, around line 2554). I did not check the audio file or whether the sound is audible on iOS in silent mode.
- **MathiasLengler non-sticky candidate path on a filled cell:** Not verified. The sticky path refuses a note on a filled cell (`sudokuActions.ts` line 117); the Rust `toggle_candidate` on a value cell was not read.
- **super-sudoku page component:** The page that holds `notesMode` state (`GameContext.tsx` provides the reducer, lines 161–176, but the component that dispatches it was not read). The desktop circle menu's `md:block` class is read as "desktop only".
- **Sudoku-Pi and LibreSudoku:** Read as ideas only. I did not read their settings screens, so I cannot say what defaults they ship.
- **Issue text:** The chogan issues are Chinese. The one-line summaries are my English paraphrase. Issue bodies are untrusted user text; I used them only as data.
- **Issue numbers quoted:** LibreSudoku #110, #84, #107, #58 are open; #141 is closed (2025-03-10). chogan #1880, #1960, #2000, #893, #965 are closed (between 14 Nov and 28 Dec 2026).

## Verification

- Checked: licences (Mathias, chogan and super-sudoku MIT; LibreSudoku, Sudoku-Pi and GNOME GPL-3.0). The GPL repos appear only as idea-only parts with no code block, so the licence rule holds. All six commit SHAs exist.
- Checked: every verbatim excerpt line by line and in order against the fetched source. All matched.
- Checked issues: LibreSudoku #110, #84, #107 and #58 are open; #141 is closed. chogan #893 is closed 2026-11-14 and its body asks for bold matching notes; #965 closed 2026-11-19; #1880 closed 2026-12-23; #1960 closed 2026-12-27; #2000 closed 2026-12-28. GNOME issues are disabled.
- Corrected: nothing was replaced; the wrong items are the P1 line range and the P6 description of the toggle (see the part notes).
- Wrong, not rewritten: Not verified says LibreSudoku #141 was closed 2025-03-10. It was closed 2026-12-14.
- Could not check: the Sudoku-Pi and LibreSudoku settings screens, the GNOME help page (CC BY-SA), the body of chogan #2000, and super-sudoku's pad behaviour (Conflicts item 9). The Sudoku-Pi pointer behaviour described in P1 was checked against its source and matches.
