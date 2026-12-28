# Hints: the data model and the words

Assessed 28 Dec 2026 by reading source through the GitHub API. Nothing was cloned or run.

> Raw material, not the contract. The "Recommended shape" below was written by an agent that saw only this area. Where it differs from `design.md`, `design.md` wins; `README.md` in this folder lists the differences.

## What we need from this area

- A hint is the next **placement** (cell and digit) plus the short chain of earlier eliminations and placements it depends on (design D14, §4). It is returned as data; the shell writes the words and highlights the cells the chain cites.
- Three hints per game (design §5 and brief). The engine works from true candidates, never from her pencil marks (design §4).
- The hint must never reveal a digit it cannot justify. An unsupported position returns "no step", never a guess (design §4, brief open question 1).
- Stage 3 covers five techniques: hidden single, naked single, locked candidates, naked pair, hidden pair. Triples, X-Wing, XY-Wing and Swordfish come with stage 4 (design §9). The wording must be plain English in our own voice (brief, design §6).
- Each technique names its roles (pattern cells, houses, the cells an elimination hits) so the shell can highlight them and the sentence can name them. Data carries no prose (design §4).
- The wording lives in the shell, one `explain(step)` table, and is swappable (design §3 seams).

## Sources

| Repo | Licence | Commit read | What we may do |
| --- | --- | --- | --- |
| komeilmehranfar/sudoku-core | MIT | 7fe225d076f2fa8c5b019362aa7e91e318d114fe | Copy or adapt, with the MIT notice kept; excerpts at most 50 lines |
| emieks/pencil-puzzles | MIT | 2b9d11b84e6c7af97a08c0a2e9b9ea2842c5ff5c | Copy or adapt, with the MIT notice kept; excerpts at most 50 lines. Vendoring is only for the D26 "adopt" outcome |
| Emerentius/sudoku | AGPL-3.0 | b3f8f46945fe3ac78e49d32162e8ef7ed12a99c6 | Idea only. No code, no excerpt, no identifiers copied |
| wyzelli/HoDoKu | GPL-3.0 | 2b48f934b0a70a73fa602ce27d3fbe22599fc144 | Idea only. No code, no excerpt, no label text copied |

Files opened, by repo:

- sudoku-core: `src/hint/teach.ts`, `src/tactics/registry.ts`, `src/tactics/types.ts`, `src/tactics/names.ts`, `src/rate/difficulty.ts`, `src/types.ts`, `src/tactics/hidden-pair.ts`, `src/tactics/naked-pair.ts`, `src/tactics/fish.ts`, `src/tactics/locked-candidates.ts`, `src/tactics/hidden-single.ts`, `src/tactics/naked-single.ts`, `tests/tactics/registry.test.ts`.
- pencil-puzzles: `crates/core/src/human.rs`, `crates/genres/sudoku/src/human.rs`, `crates/genres/sudoku/src/rate.rs`, `crates/genres/sudoku/tests/hint.rs`, `crates/genres/sudoku/src/lib.rs`, `web/src/hints.js`.
- Emerentius/sudoku: `src/strategy/deduction.rs` (read for the idea only).
- HoDoKu: `src/intl/SolutionStep.properties` (read for the idea only; labels not copied).

## Parts

### P1 - Teaching hint as one data object
- **Source:** komeilmehranfar/sudoku-core, src/hint/teach.ts, MIT
- **Kind:** adapt
- **What it does:** One object carries everything a hint UI needs: the technique label, the focus cell, the house or pattern cells to ring, the cells that explain the reasoning, the eliminations to paint, a short explanation and the full engine step. It is the whole answer in one value; the UI decides what to show first. The engine's `step` is kept inside, so a "continue" can apply it.
- **Excerpt:** (verbatim, lines 77–104)
```ts
export interface TeachingHint {
  strategy: string;
  /** Display label, e.g. Hidden Single (Box) / Swordfish */
  label: string;
  type: StepType;
  digit: number | null;
  /** Cell where the placement/focus lands */
  focusCell: number | null;
  /** House / pattern cells to ring-highlight */
  regionCells: number[];
  /** Cells that explain why (e.g. kite nodes / same digit peers) */
  relatedCells: number[];
  /** Primary digit for tip copy (first elim / placement); null if none */
  highlightDigit: number | null;
  /** All digits involved in the pattern (e.g. naked pair {2,6}) — green on digitCells */
  patternDigits: number[];
  /** Pattern / causing cells (green candidate glow for patternDigits) */
  digitCells: number[];
  /** Exact eliminations to paint red: cell + digit */
  elimMarks: Array<{ index: number; digit: number }>;
  /** Short explanation for the final tip */
  explanation: string;
  /** Exact engine step (apply on preview continue / to main board) */
  step: SolvingStep;
  /** Snapshot shown in the hint UI (before applying this step) */
  previewBoard: number[];
  previewCandidates: number[][];
}
```
- **Shaped for us:** Do not adopt this type as the hint. It is one teaching step, not a placement with a chain: `teachHint` returns the first useful step, which may be an elimination, and the design needs every hint to end in a placement. Keep the idea of one object with `regionCells`, `elimMarks` and the placement digit, and replace the fields with the ones in "Recommended shape" below (`Hint`, `ChainStep`, `PatternCell`, `Removal`). Lives in `crates/engine/src/hint.rs` (Rust) and `shell/src/hints/types.ts` (TypeScript, derived per D27). The `previewBoard`/`previewCandidates` snapshot is not needed: the shell already has the live state.
- **Risks:** Their `name` strings are not stable identifiers. `names.ts` maps the naked single to the title "Visual Elimination Strategy" and the hidden single to "Single Candidate Strategy". Do not copy those strings; our technique ids are enum variants, and the wording table is keyed on them.
- **Verified:** WRONG - the excerpt is verbatim in komeilmehranfar/sudoku-core src/hint/teach.ts, but the TeachingHint interface is at lines 76-103, not 77-104. The label claims in Risks are correct: names.ts maps HIDDEN_SINGLE to 'Single Candidate Strategy' and NAKED_SINGLE to 'Visual Elimination Strategy'.

### P2 - Staged hint pages: point, then reason, then place
- **Source:** emieks/pencil-puzzles, web/src/hints.js (function `hintPages`), MIT
- **Kind:** adapt
- **What it does:** Turns the engine's ordered steps into pages. Page one only says where to look ("Look at {area}"). Each later page covers one technique group, shows its text, the cells it looks at (`area`) and the cells it is about (`target`). The last page names the placement. Consecutive steps of the same technique merge into one page.
- **Excerpt:** (verbatim)
```js
export function hintPages(genre, steps, {index, valueName, places, placeText, where, limit}) {
  const groups = [];
  for (const step of steps) {
    const last = groups.at(-1);
    const same = last && last.technique === step.technique && (!CLUE_LINES.has(step.technique) || JSON.stringify(last.places) === JSON.stringify(step.places));
    if (same && step !== steps.at(-1)) { last.places.push(...step.places); last.removed.push(...step.removed); }
    else groups.push({technique: step.technique, places: [...step.places], removed: [...step.removed]});
  }
  const pages = groups.map((group, k) => {
    const final = k === groups.length - 1, target = new Set(final ? places : group.removed.map(l => index(l.place)));
    let area = new Set([...group.places.map(index), ...target]);
    if (SPREAD.has(group.technique) || area.size > limit) area = new Set(target);
    const values = [...new Set(group.removed.map(l => valueName(l.value)))];
    const text = HINTS[genre]?.[group.technique] ?? 'The rules leave one choice here.';
    const result = final ? placeText : values.length <= 3 ? `This rules out ${values.join(' and ')} in the outlined places.` : 'This rules out some choices in the outlined places.';
    return {text: text.includes('{area}') ? text.replaceAll('{area}', where(area)) : text, result, area, target, clues: CLUE_LINES.has(group.technique)};
  });
  return [{text: `Look at ${where(pages[0].area)}.`, result: '', area: pages[0].area, target: new Set(), clues: pages[0].clues}, ...pages];
}
```
- **Shaped for us:** This is the staging we want for the shell: point first, then the chain one technique at a time, then the placement. Write it as `shell/src/hints/pages.ts` with our own names: `hintPages(steps: ChainStep[], placement: Placement): HintPage[]`, where `HintPage = { kind: 'look' | 'reason' | 'place'; houses: HouseRef[]; cells: number[]; target: number[]; text: string }`. Keep the rule that the first page names only the house, and that a large area collapses to the target (`limit`). Words come from `explain(step)` (see the table), not from a `HINTS` object keyed on genre. Stage 3 has no other genres, so drop the genre key.
- **Risks:** The `SPREAD` set (techniques whose reasoning spreads over the board, so the hint points only at the target) is a judgement made for many genres. For sudoku we use only the hidden and naked singles and the pair techniques, so review whether any of them should collapse. Their file is minified-style one-line code; read it as an idea, not as a file to paste.
- **Verified:** confirmed - the excerpt is verbatim in emieks/pencil-puzzles web/src/hints.js (hintPages).

### P3 - Keep only the chain one placement needs
- **Source:** emieks/pencil-puzzles, crates/core/src/human.rs (`HumanStep` fields, function `steps_to_mark`), MIT
- **Kind:** adapt
- **What it does:** Each recorded step lists the earlier steps it depends on (`depends_on`), computed from the cells it needed as support. `steps_to_mark` walks those links backwards from the first step that settles a value a player can mark, keeps only those steps, and drops bookkeeping that is not needed. The result is the minimal chain for one placement.
- **Excerpt:** (verbatim, the step record, lines 28–51)
```rust
/// One recognized pattern and the candidates it keeps.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HumanStep {
    /// Name of the pattern found, such as `hidden_single`.
    pub technique: &'static str,
    /// Level of the technique that found it.
    pub level: Difficulty,
    /// Kind of the technique that found it.
    pub kind: Kind,
    /// Every variable needed to establish the pattern, including negative premises.
    pub support: Vec<usize>,
    /// Genre-defined rule instances (rows, regions, lines) the pattern uses.
    pub units: Vec<usize>,
    /// Variables and the candidate masks they keep.
    pub changes: Vec<(usize, u16)>,
    /// Candidate snapshots the proof depends on.
    pub premises: Vec<(usize, u16)>,
    /// Earlier step indices that established those snapshots.
    pub depends_on: Vec<usize>,
    /// Size of the explanation.
    pub proof_nodes: u32,
    /// The variable and value this step writes in; it then counts as placed.
    pub places: Option<(usize, u16)>,
}
```
and the backwards walk (verbatim, from `steps_to_mark`):
```rust
    let skill = |k: usize| trace.steps[k].kind == Kind::Skill;
    // The steps `target` depends on, in order, ending with `target`.
    let path = |target: usize| {
        let mut needed = BTreeSet::from([target]);
        let mut todo = vec![target];
        while let Some(k) = todo.pop() {
            for &p in &trace.steps[k].depends_on {
                if needed.insert(p) {
                    todo.push(p);
                }
            }
        }
        needed
    };
```
- **Shaped for us:** Our `Step` in `crates/engine/src/technique.rs` needs `depends_on: Vec<usize>` (indices into the same trace) and the `places` field. Write the walk in `crates/engine/src/hint/chain.rs` as `fn chain_for(trace: &Trace, target: usize) -> Vec<usize>`, returning indices in order, ending at `target`. Then the hint is: trace forward from the live board until the first placement (design §4 step 1), take that placement's index, call `chain_for`, and keep only the eliminations in that set (step 2). Keep placements that a later step needs as chain steps too, not only eliminations, because a hidden single may rest on an earlier placement.
- **Risks:** Their `depends_on` is built from `support` through a `dependencies` map (in the analyzer, not the excerpt). Our trace must build that map the same way or `chain_for` returns too little. Their walk does not stop at the first placement by itself; the caller chooses the target. Keep that split.
- **Verified:** WRONG - the excerpt is verbatim, but the HumanStep definition in crates/core/src/human.rs runs from line 27 (doc comment) to line 50 (closing brace), not 28-51. The backwards-walk excerpt matches steps_to_mark. The dependencies map that builds depends_on exists at core human.rs 444-476.

### P4 - Order techniques so the rank never falls, and the rating does not inflate
- **Source:** komeilmehranfar/sudoku-core, src/tactics/registry.ts (array `TACTICS` and its doc comment), tests/tactics/registry.test.ts, and src/rate/difficulty.ts (`SCORE_BUMP` comment). Also emieks/pencil-puzzles, crates/core/src/human.rs (`TECHNIQUES` array and its comment), MIT
- **Kind:** adapt
- **What it does:** sudoku-core keeps the techniques in one array sorted by a numeric rank, and a test asserts the array stays sorted, so the solver always takes the easiest step that fires. Its doc comment states the reason in one line: an easier tactic listed after a harder one inflates the rating. pencil-puzzles lists the techniques in policy order with a level for each and says every family is exhausted before the next begins.
- **Excerpt:** (verbatim doc comment, sudoku-core registry.ts lines 641–645)
```ts
/**
 * Sorted by `rank`, easiest first. The solver takes the first tactic that
 * fires, and the rating is the hardest rank used — so an easier tactic listed
 * after a harder one would inflate ratings (registry.test.ts enforces this).
 */
```
- **Shaped for us:** `crates/engine/src/technique.rs` gets `pub const LADDER: [Technique; 5]` for stage 3 (`HiddenSingle, NakedSingle, LockedCandidates, NakedPair, HiddenPair`), in that order, and a unit test `ladder_is_sorted_by_rank` that reads each variant's `rank()` (a `match`, so adding a variant fails the build until it has a rank). Use the exhaustive `match` for `rank()` as the armed check (design §3). Keep the grader's rule: the grade is the hardest rank used, plus counts, with no weighted score (design §4). sudoku-core's `SCORE_BUMP` in difficulty.rs is the weighted-score bump the design warns about; do not adopt it.
- **Risks:** Their rank numbers (1.5, 2.3, 2.6 ...) are a judgement. Ours must be pinned in the grader and the whole bank regraded whenever they change (design §4). The ordering test catches an out-of-order array, not a wrong rank.
- **Verified:** WRONG - the excerpt is verbatim, but its location is wrong. src/tactics/registry.ts has 73 lines; the doc comment sits at lines 32-36 (the 'lines 641-645' reference does not exist). The ordering test is at registry.test.ts 31-33 as stated. The rank values quoted in Risks (1.5, 2.3, 2.6) were not checked.

### P5 - Refuse a wrong mark with its row and column, never a reveal
- **Source:** emieks/pencil-puzzles, crates/genres/sudoku/src/rate.rs (function `from_marks`), crates/genres/sudoku/tests/hint.rs; issue #44 (title read: "Fix Sudoku's wrong mark error showing a cell index", closed 27 Dec 2026), MIT
- **Kind:** adapt
- **What it does:** Before any hint, every placed mark is checked against the solution. A wrong mark stops the hint with an error that names its row and column counted from one. The hint is not computed on top of a wrong mark, and no digit is revealed. The issue closed on 27 Dec 2026 for the cell-index wording, which shows the message is user-facing.
- **Excerpt:** (verbatim, from `from_marks`)
```rust
    for (i, &v) in answer.cells.iter().enumerate() {
        if v != 0 {
            placed[i] = true;
            if v != solution.cells[i] {
                return Err(HintError::InvalidAnswer(format!(
                    "the mark in row {}, column {} is wrong",
                    i / n + 1,
                    i % n + 1
                )));
            }
            masks[i] &= 1 << (v - 1);
        }
    }
```
- **Shaped for us:** This conflicts with design §4 and brief question 1 (see Conflicts). Our version: in `crates/game/src/hint.rs`, compare each placed digit with the stored solution before any chain search. A wrong placed digit becomes an empty cell for the chain (design §4), and if the board still disagrees with the solution, return `HintOutcome::BoardWrong` with no location. Words for that outcome live in `shell/src/hints/explain.ts`. The row/column-from-one rule from issue #44 applies to any location we do show, in the words only (data stays 0-based).
- **Risks:** Their error names the location; ours, per the brief's proposal, does not. Owner to decide. If the board is wrong and mistakes are off, the chain may still be correct for the rest of the board. Test it.
- **Verified:** confirmed - the excerpt matches emieks/pencil-puzzles rate.rs from_marks, with the error at lines 119-123. Issue #44 is closed (closed_at 2026-12-27) and its title is as quoted.

### P6 - Roles for the pair and the hidden pair
- **Source:** komeilmehranfar/sudoku-core, src/tactics/naked-pair.ts and src/tactics/hidden-pair.ts (the `step(...)` returns), MIT
- **Kind:** adapt
- **What it does:** A naked pair is two cells in one house with the same two candidates. The eliminations hit the other cells of that house. A hidden pair is two digits that fit only in the same two cells of one house. Their `patternCells` are the two cells, `patternDigits` the two digits, and `regionCells` the house. The eliminations are the other digits left in those two cells.
- **Excerpt:** (verbatim, the hidden pair return, from `src/tactics/hidden-pair.ts`)
```ts
              return step(
                { title: STRATEGY.HIDDEN_PAIR, type: STEP_TYPE.ELIMINATION },
                updates,
                {
                  patternCells: [a[0], a[1]],
                  patternDigits: [d1, d2],
                  regionCells: [...house],
                },
              );
```
- **Shaped for us:** Our `ChainStep` for a naked pair: `technique: NakedPair`, `pattern` = the two cells with `Role::PairCell`, `houses` = the one house, `removes` = each other empty cell in that house with each pair digit. For a hidden pair: `pattern` = the two cells with `Role::PairCell`, the two digits go in a `digits: [Digit; 2]` field on `ChainStep` (or a `Pattern` enum), `houses` = the house, `removes` = the other digits in those two cells. Place it in `crates/engine/src/techniques/pairs.rs`. Sentence templates are in the table below.
- **Risks:** Their `updates` for the naked pair skip only the two pair cells. Check that the naked-pair search returns a removal only when at least one candidate is actually removed (they do, with `updates.length > 0`), or the hint could name a pair that changes nothing.
- **Verified:** confirmed - the hidden-pair.ts return matches (patternCells, patternDigits, regionCells). naked-pair.ts line 44 is `if (updates.length > 0)`.

### P7 - Name every cell's role in a pattern (idea only)
- **Source:** Emerentius/sudoku, src/strategy/deduction.rs (the `Deduction` enum: its variants for subsets, locked candidates and wings), AGPL-3.0
- **Kind:** idea-only
- **What it does:** Each recorded deduction keeps its pattern as named parts instead of one flat list: a locked-candidates record names its miniline and whether it is the pointing or claiming kind; a subset record names its house, its cell positions and its digits; a wing record names one hinge cell and a set of pincer cells, separately. A shell can then tell a reader which cell is the hinge and which are the pincers.
- **Excerpt:** none (idea only).
- **Shaped for us:** Give `PatternCell` a role instead of a bare index, so the engine says "this is the hinge" and "these are the pincers", and the words can use those names. Our roles: `PairCell`, `TripleCell`, `Hinge`, `Pincer`, `Base`, `Cover`, `Single`. Locked candidates is two `Technique` variants, `LockedPointing` and `LockedClaiming` (see the model), so the kind is part of the technique, not of the cells. Written from our own design in `crates/engine/src/hint.rs`.
- **Risks:** The idea is clear; the code is AGPL-3.0, so nothing is copied, including names of variants.
- **Verified:** confirmed - Emerentius/sudoku deduction.rs: LockedCandidates has miniline and is_pointing, Subsets has house, positions and digits, Wing has hinge and pincers. The licence is AGPL-3.0 (API). No excerpt is present.

### P8 - How a solution step is named for the reader (idea only)
- **Source:** wyzelli/HoDoKu, src/intl/SolutionStep.properties (the label set read for the idea), GPL-3.0
- **Kind:** idea-only
- **What it does:** The step text is built from a few plain labels: the kind of house (cell, line, column, block), a connector such as "connected by", and a word for the pattern's parts (for example "fins in" or "siamese"). The reader sees the pattern named in short words, with its houses named in the sentence.
- **Excerpt:** none (idea only; label text not copied).
- **Shaped for us:** Keep our wording in one table, keyed by technique and role, in `shell/src/hints/explain.ts`. Name houses in the sentence ("row 4", "box 2", "column 7"), in one place, using the same counting-from-one rule as P5. Do not build sentences from fragments that are joined at run time; write each template whole, so each one reads as English.
- **Risks:** HoDoKu is a solver for experts and its vocabulary is technical. Use the template style in the table, not its labels.
- **Verified:** confirmed - wyzelli/HoDoKu SolutionStep.properties contains the labels the idea uses (cell, column, line, block, connected by, Fins in, Siamese). The licence is GPL-3.0 (API). No excerpt is present.

## Recommended shape for our build

Files (all names ours; sizes kept under the design's limits: 300 lines a file, 40 a function):

- `crates/engine/src/hint.rs`: the public hint types (below), the `HintOutcome` enum.
- `crates/engine/src/technique.rs`: the `Technique` enum, `rank()`, `LADDER`.
- `crates/engine/src/hint/chain.rs`: `chain_for`, the backwards walk (P3).
- `crates/engine/src/techniques/` (one file per family): `singles.rs`, `locked.rs`, `pairs.rs`. Each technique is one function `find(board, candidates) -> Option<ChainStep>` per design §4.
- `crates/game/src/hint.rs`: `request_hint(state, now_ms) -> (State, HintOutcome)`; enforces three hints per game and the "not during game over" rule.
- `crates/wasm/src/lib.rs`: exports `request_hint` for the shell.
- `shell/src/hints/types.ts`: the TypeScript types below (derived from the Rust by wasm-bindgen per D27; this file is the target shape).
- `shell/src/hints/explain.ts`: `explain(step: ChainStep, placement: Placement): string` and `explainPlacement(...)`, the wording table below.
- `shell/src/hints/pages.ts`: `hintPages(...)` (P2).
- `shell/src/hints/explain.test.ts`: one template test per technique, plus a test that every `TechniqueId` has a template (the exhaustive check).

Rust data model (crates/engine/src/hint.rs):

```rust
pub struct Hint {
    pub placement: Placement,
    pub chain: Vec<ChainStep>,
}

pub struct Placement {
    pub cell: Cell,
    pub digit: Digit,
}

pub struct ChainStep {
    pub technique: Technique,
    pub pattern: Vec<PatternCell>,
    pub digits: Vec<Digit>,
    pub houses: Vec<House>,
    pub removes: Vec<Removal>,
    pub places: Option<Placement>,
    pub depends_on: Vec<usize>,
}

pub struct PatternCell {
    pub cell: Cell,
    pub role: Role,
}

pub struct Removal {
    pub cell: Cell,
    pub digit: Digit,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum House {
    Row(u8),
    Column(u8),
    Box(u8),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    Single,
    PairCell,
    TripleCell,
    Hinge,
    Pincer,
    Base,
    Cover,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Technique {
    HiddenSingle,
    NakedSingle,
    LockedPointing,
    LockedClaiming,
    NakedPair,
    HiddenPair,
    NakedTriple,
    HiddenTriple,
    XWing,
    XyWing,
    Swordfish,
}

pub enum HintOutcome {
    Hint(Hint),
    Solved,
    BoardWrong,
    NoStep,
}
```

Notes on the model:

- `Cell` is 0–80 and `Digit` is 1–9, as design §3 already requires. `House` is 0-based in data; the words add one.
- `ChainStep.places` is set only on a placement step in the chain. The final placement is `Hint.placement`, not a `ChainStep`. A hidden single that rests on an earlier placement lists that earlier placement as a chain step.
- `depends_on` holds indices into `Hint.chain`.
- `Technique` has no `Other` variant. An unknown step is a bug, so the match in `explain` must be exhaustive.
- Serde: `#[serde(rename_all = "kebab-case")]` on the enums, so the TypeScript ids are the kebab names used in `TechniqueId` below.

TypeScript type the shell receives (shell/src/hints/types.ts):

```ts
export type TechniqueId =
  | 'hidden-single' | 'naked-single'
  | 'locked-pointing' | 'locked-claiming'
  | 'naked-pair' | 'hidden-pair'
  | 'naked-triple' | 'hidden-triple'
  | 'x-wing' | 'xy-wing' | 'swordfish';

export type RoleId = 'single' | 'pair-cell' | 'triple-cell' | 'hinge' | 'pincer' | 'base' | 'cover';

export type HouseRef = { kind: 'row' | 'column' | 'box'; index: number };

export interface PatternCellDto { cell: number; role: RoleId }
export interface RemovalDto { cell: number; digit: number }

export interface ChainStepDto {
  technique: TechniqueId;
  pattern: PatternCellDto[];
  digits: number[];
  houses: HouseRef[];
  removes: RemovalDto[];
  places: { cell: number; digit: number } | null;
  dependsOn: number[];
}

export interface HintDto {
  placement: { cell: number; digit: number };
  chain: ChainStepDto[];
}

export type HintOutcome =
  | { kind: 'hint'; hint: HintDto }
  | { kind: 'solved' }
  | { kind: 'board-wrong' }
  | { kind: 'no-step' };
```

Wording table for `explain(step)`. Each row is one sentence template. `{house}` is the house in words ("row 4", "column 7", "box 2"). `{cells}` lists cells by name ("R4C2"-style is NOT used; use "the cell in row 4, column 2" once and "the other cells" after). `{digit}`, `{d1}`, `{d2}` are digits. Final placement is always the last line of the hint: "So {digit} goes in {cell}."

| Technique | Roles it names | Template (our words) |
| --- | --- | --- |
| hidden-single | `Single` (the cell), `houses` (the one house) | "In {house}, every empty cell except this one has ruled out {digit}." |
| naked-single | `Single` (the cell), the cells that rule out the other digits | "Every other digit is already ruled out for this cell by the cells in its row, column and box." |
| locked-pointing | `Base` (the cells of the digit inside the box), `houses` (box and line) | "In {box}, {digit} can only go in {line}. So {digit} has to sit in those cells, and it can be removed from the rest of {line}." |
| locked-claiming | `Base` (the cells of the digit in the line), `houses` (line and box) | "In {line}, {digit} can only go in {box}. So {digit} has to sit in those cells, and it can be removed from the rest of {box}." |
| naked-pair | `PairCell` (the two cells), `digits` (the two) | "These two cells can only hold {d1} or {d2}. Between them they use up both, so {d1} and {d2} can be removed from the other cells in {house}." |
| hidden-pair | `PairCell` (the two cells), `digits` (the two) | "In {house}, {d1} and {d2} can only go in these two cells. So those cells must hold {d1} and {d2}, and the other notes come out of them." |
| naked-triple | `TripleCell` (three cells), `digits` (three) | "These three cells can only hold {d1}, {d2} or {d3} between them. So those digits can be removed from the other cells in {house}." |
| hidden-triple | `TripleCell` (three cells), `digits` (three) | "In {house}, {d1}, {d2} and {d3} can only go in these three cells. So those cells keep only those digits." |
| x-wing | `Base` (the four corners), `Cover` (the two lines the corners fall on), `houses` | "{digit} in {line1} and {line2} can only go in the same two {lines2}. It has to use one cell in each, so it can be removed from the rest of those {lines2}." |
| xy-wing | `Hinge`, `Pincer` (two), `digits` (x, y, z) | "The hinge can only be {x} or {y}. Each pincer shares one of those digits and {z}. Whichever the hinge takes, one pincer gets {z}, so {z} can be removed from the cells that see both pincers." |
| swordfish | `Base` (the nine cells), `Cover` (three lines), `houses` | "In three {lines}, {digit} can only go in the same three crossing {lines}. So {digit} can be removed from the rest of those {lines}." |

Placement sentence for every technique that places: "So {digit} goes in {cell}."

Hint stage words (pages.ts), reveal order: (1) "Look at {house}." — houses only, no digit; (2) one page per technique group, the template above, with the pattern cells ringed; (3) the placement sentence, with the target cell ringed and the digit shown only here, and only if she asked for it at that stage (see open questions).

Unsupported outcomes (words, shell only):
- `solved`: "This puzzle is already solved."
- `board-wrong`: "Something on the board is wrong. Fix it, then ask again."
- `no-step`: "There is no next logical step from here with the techniques we use yet." (do not name a technique)

## Conflicts with design.md

1. **§4 "Used by `bankgen` and by tests, never by a hint" (the solver).** The design also says a hint must detect "if the board still disagrees with the solution", which needs the solution. pencil-puzzles resolves this by calling its solver inside `hint` (`from_marks` calls `solve`). Our fix that keeps the rule: §5 already stores the puzzle's solution in game state, so `request_hint` passes that stored solution to the engine and the solver is not called. Owner or designer to confirm the wording of §4.
2. **D14 and §4: "A digit already marked wrong is treated as an empty cell."** pencil-puzzles refuses instead and names the cell (P5). The brief's open question 1 proposes saying "something is wrong" without a location. The design and the brief agree on the location rule; the design's "treated as empty" is a third option. Choose one: recommend the design's rule (treat as empty, continue if the rest is consistent) with the brief's no-location wording.
3. **D14: "the hint is the next placement."** sudoku-core's `teachHint` returns the first useful step, which can be an elimination or a note reconciliation. Our design is correct; do not adopt its selection. Recorded so nobody copies `teachHint`'s shape.
4. **D14: "The engine works from true candidates, never from her pencil marks."** sudoku-core reconciles her marks first (its `findIllegalHint` and `findUnjustifiedMissingAdd` teach removing illegal notes and adding missing ones). pencil-puzzles works from placed digits only. The design agrees with pencil-puzzles. No change, but the reconciliation feature is not part of the hint.
5. **D26 and §4: "its public step type leaves out the cells and houses a hint must highlight."** This is true of the public `Step` in pencil-puzzles' API, which carries `removed`, `proof` and `level`. The internal `HumanStep` does carry `support` (cells) and `units` (houses), and `depends_on`. D26's adopt path would need the internal type, not the public one. Correct the wording of §4 when the spike is written.
6. **§4 ladder names.** The design says "locked candidates". sudoku-core calls the same family "Pointing Elimination" and pencil-puzzles calls it `locked_candidates` with both kinds. Use `LockedPointing` and `LockedClaiming` in the engine, one family in the design. No change to the ladder.
7. **§4 "No weighted score: every project surveyed that used one let it push puzzles across level lines."** Consistent with what we read: sudoku-core's `SCORE_BUMP` in src/rate/difficulty.ts moves a grade up one level on a weighted score. pencil-puzzles' level is the hardest step's and its score is the total proof size, reported and not used for the level. No change.

## Open questions

1. **Reveal in stages or at once.** Proposed: three taps. First "Look at {house}", then the reasoning with cells ringed, then "Place it" for the digit. Brief question 2 proposes explain-only; this is a finer version. Hers.
2. **Wrong board.** Location or no location (see Conflicts 2). Brief question 1 says no location. Hers or the owner's.
3. **Does a hint that fails (no step) use up one of the three?** Proposed: no, since she got nothing.
4. **Level 7 and 8 wording.** Triple, X-Wing, XY-Wing and Swordfish templates are drafted above for later stages; each needs a read by her before it ships, since "xy-wing" and "swordfish" are unfamiliar words to most players.
5. **Hidden single and naked single as the first hint.** With a Master or Extreme grid, the first step may be a single that the chain makes obvious. Check on the calibration grids that a plain single does not look like a cheat.
6. **Do we name the pattern at all for singles?** Hidden single is the one she most needs named. Keep the name in the table, not on the screen, until she says.

## Not verified

- The sudoku-core UI that stages its teaching hint (not in this repo, so the staging in P1 is the data shape only).
- pencil-puzzles' `Hint` and `HintStep` type definitions (`crates/core/src/lib.rs` and `crates/core/src/human.rs` top) and the `dependencies` map that builds `depends_on`; only their use was read.
- pencil-puzzles' `crates/genres/sudoku/src/human.rs` technique bodies for `hidden_single`, `naked_single` and `locked_candidates` (the engine functions); only the profile order and levels were read.
- sudoku-core `tests/` fixtures beyond `tests/tactics/registry.test.ts`, and `web/tests/hints.test.mjs` in pencil-puzzles (not opened).
- sudoku-core's `src/tactics/locked-candidates.ts` text is read; its `claiming` branch (`houseType`) was read as code, not run.
- HoDoKu's step-building code. Only `src/intl/SolutionStep.properties` was opened. Its labels were used for the idea only.
- Issue bodies: only titles and states were read for the search hits. pencil-puzzles #44 was read in full. The search for "hint" on sudoku-core returned no issues. HoDoKu #23 (regression, "No step found" for an ALS-XY-Chain search) is a titled hit only and bears on the no-step outcome; its body was not read.
- Emerentius/sudoku issue #2 "Human Strategies" (2018) was found by search but its body was not read.
- Whether any user of these projects asked for staged versus immediate hints. The issue searches found none on this, so the staging choice rests on the design and the brief.

## Verification

Checked against the pinned commits, read through the GitHub API: every part's file path, line range and excerpt (whitespace-insensitive substring match); the licences (sudoku-core MIT, pencil-puzzles MIT, Emerentius AGPL-3.0, HoDoKu GPL-3.0, all from the API); sudoku-core names.ts labels; the sudoku-core registry test (ordering assertion at 31-33); the SCORE_BUMP weighted-score bump in difficulty.ts (lines 33 and 119-122); the naked-pair `updates.length > 0` guard; pencil-puzzles issue #44 (closed 27 Dec 2026, title as quoted), the wrong-mark test text in tests/hint.rs; the Emerentius Deduction variants; the HoDoKu labels; pencil's dependencies map (core human.rs 444-476).

Corrected (line references, not rewritten in the body): P1 TeachingHint is at 76-103 of teach.ts; P3 HumanStep is at 27-50 of core human.rs; P4 the sudoku-core doc comment is at 32-36 of registry.ts (the file has 73 lines).

Not checked: the body of teachHint (teach.ts line 548), so the 'returns the first useful step' claim in Conflicts 3 is unverified; the rank values quoted in P4 (1.5, 2.3, 2.6); the "Not verified" entry that says pencil's dependencies map was not read is now out of date (the map was read at core human.rs 444-476); Emerentius issue #2 and the sudoku-core fixtures remain unread.
