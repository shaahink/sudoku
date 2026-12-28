# The pencil-puzzles engine: adopt or write our own

Assessed 28 Dec 2026 by reading source through the GitHub API. Nothing was cloned or run.

> Raw material, not the contract. The "Recommended shape" below was written by an agent that saw only this area. Where it differs from `design.md`, `design.md` wins; `README.md` in this folder lists the differences.

## What we need from this area

- Rate a unique 9x9 Sudoku by the hardest human technique it needs, in one fixed policy order, and regrade every shipped bank puzzle with our own engine (design.md D15, D26, §4 Grader).
- A hint is the next placement plus the short chain of earlier eliminations that justify it, returned as data, and it never uses the solution (design.md D14, §4 Hint).
- First-release ladder: hidden single, naked single, locked candidates, naked pair, hidden pair. Then triples, quads, X-Wing, XY-Wing, Swordfish (design.md §4 Ladder).
- A pure Rust engine: typed `Cell`, `Digit` and `Candidates`, enums for techniques, no `unwrap`, 40-line functions, 5 arguments, 300-line files (design.md §3 and §7). Removed candidates stay removed (§4 Board model).
- Hints show the cells their reasoning cites, briefly, and never show a matching-digit highlight (brief.md "What she asked for" and assumption 6).
- No generator on the phone. Uniqueness comes from our own brute-force solver, used by `bankgen` and tests, never by a hint (design.md D15, §4 Uniqueness).

## Sources

| Repo | Licence | Commit read | What we may do |
| --- | --- | --- | --- |
| emieks/pencil-puzzles | MIT (LICENSE: "Copyright (c) 2026 The pencil-puzzles contributors") | 2b9d11b84e6c7af97a08c0a2e9b9ea2842c5ff5c (HEAD of main, pushed 2026-12-28) | Copy or adapt. Keep the MIT notice in any file that carries copied code. Verbatim excerpts only, 50 lines at most per part |

## Parts

### P1 - Hint entry points: a chain ending in a settled value
- **Source:** emieks/pencil-puzzles, crates/genres/sudoku/src/rate.rs (lines 140-189), MIT
- **Kind:** adapt
- **What it does:** `hint` (line 141) returns the first skill step after bookkeeping as a public `Step`. That step carries removed candidates and no placement field. `from_marks` (lines 95-138) calls `solve` on every hint (line 105). A wrong mark is an error that names the row and column (lines 118-123). `hint_steps` (line 168) is the useful one: it calls `steps_to_mark` (P8) and returns the chain ending in the value the player can mark. `lone_candidate` (line 156) covers a cell with one candidate from the start.
- **Excerpt:**

```rust
/// Return the next human step; unsupported logic produces Unrated, never a reveal.
pub fn hint(puzzle: &Puzzle, answer: &Answer, budget: &Budget) -> Result<Hint, HintError> {
    let Some((a, initial)) = from_marks(puzzle, answer, budget)? else {
        return Ok(Hint::Solved);
    };
    // Bookkeeping is applied silently: the hint is the first step a solver
    // has to spot. If bookkeeping alone finishes the grid, show it.
    human::first_skill_step(&a, initial.clone(), |i, v| literal(puzzle, i, v))
        .or_else(|| trace_from(puzzle, &a, initial.clone()).into_iter().next())
        .or_else(|| lone_candidate(puzzle, answer, &initial).map(|hint| hint.step))
        .map(Hint::Step)
        .ok_or(HintError::Rating(RateError::Unrated))
}

/// The hint for an empty cell with one candidate from the start, which is
/// the cell of a 1x1 grid: no step of a trace settles it.
fn lone_candidate(puzzle: &Puzzle, answer: &Answer, masks: &[u16]) -> Option<HintStep> {
    let i = (0..masks.len())
        .find(|&i| masks[i].count_ones() == 1 && puzzle.givens()[i] == 0 && answer.cells[i] == 0)?;
    let digit = masks[i].trailing_zeros() as usize;
    Some(human::only_candidate(
        "naked_single",
        literal(puzzle, i, digit),
    ))
}

/// The steps from a player's marks to the next value they can mark. Empty
/// when the answer is solved.
pub fn hint_steps(
    puzzle: &Puzzle,
    answer: &Answer,
    budget: &Budget,
) -> Result<Vec<HintStep>, HintError> {
    let Some((a, initial)) = from_marks(puzzle, answer, budget)? else {
        return Ok(Vec::new());
    };
    let steps = human::steps_to_mark(
        &a,
        initial.clone(),
        |i, v| literal(puzzle, i, v),
        |_, _| true,
    );
    if steps.is_empty() {
        return match lone_candidate(puzzle, answer, &initial) {
            Some(step) => Ok(vec![step]),
            None => Err(HintError::Rating(RateError::Unrated)),
        };
    }
    Ok(steps)
}
```

- **Shaped for us:** Keep the shape of `hint_steps`: a chain whose last step settles one value. Drop `hint` and the `solve` call. Our `crates/engine/src/hint.rs` gets `pub fn next_placement(puzzle: &Puzzle, marks: &Marks, budget: &mut Budget) -> Result<Hint, HintError>`, where `Hint` is `Solved`, `Next(HintChain)` or `Stuck`. Marks the shell has already judged wrong arrive as empty cells, as design.md §4 says. The engine never sees the solution. The `lone_candidate` case becomes a `Step` with `Technique::NakedSingle` and no pattern cells.
- **Risks:** `hint_steps` still calls `solve` through `from_marks`, so the rule "never by a hint" must be built in ourselves. The wrong-mark error text and the policy differ from design.md §4 and brief.md open question 1 (see Conflicts).
- **Verified:** confirmed - the excerpt is the text of pencil rate.rs (whitespace aside). `hint` at line 141, `from_marks` at 95 with `solve` at 105, the wrong-mark error at 119-123, `hint_steps` at 168 and `lone_candidate` at 156 all match.

### P2 - The public step, literal and proof types
- **Source:** emieks/pencil-puzzles, crates/core/src/place.rs (lines 132-157), MIT
- **Kind:** adapt
- **What it does:** `Literal` names one value of one variable as a `Place` and a `String`. `Step` is `level`, `technique` (a `String`), `removed: Vec<Literal>` and an optional `PatternProof`. `PatternProof` holds `facts` (a `CandidateFact` for each premise cell, listing the candidates it still has), `predecessors` (indices of earlier steps) and `inference_nodes`. Nothing here records which value is placed, the roles of the pattern cells, or the houses used. Houses are dropped when the trace is made public (`public_steps` in crates/core/src/human.rs, lines 530-569).
- **Excerpt:**

```rust
/// A statement that a variable has a value, such as "the cell in row 1,
/// column 2 is shaded" (a literal, in the terms of `docs/difficulty.md`).
#[derive(Clone, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
#[cfg_attr(feature = "serde", derive(serde::Serialize))]
pub struct Literal {
    /// The variable.
    pub place: Place,
    /// The value, written as in the genre's text format, such as `#`.
    pub value: String,
}

/// One step of a rating, for hints and explanations (L19).
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "serde", derive(serde::Serialize))]
#[non_exhaustive]
pub struct Step {
    /// The level of the technique used.
    pub level: crate::Difficulty,
    /// The technique's stable name, such as `hidden_single`.
    pub technique: String,
    /// The candidates the step removed.
    pub removed: Vec<Literal>,
    /// Pattern premises and earlier deductions supporting this step, when available.
    #[cfg_attr(feature = "serde", serde(skip_serializing_if = "Option::is_none"))]
    pub proof: Option<PatternProof>,
}
```

- **Shaped for us:** `crates/engine/src/step.rs` keeps the idea of `predecessors` as indices into the trace, but types everything: `Cell` and `Digit` replace `Place` and `String`. Add a `Placement` field and a role on every pattern cell. Houses are a list of `House` values. The shell words the step in `shell/src/explain.ts`, not in the engine.
- **Risks:** Pencil's `Literal.value` is a string, so a caller has to parse digits back out. Its `#[non_exhaustive]` and serde attributes are library concerns and we do not need them.
- **Verified:** confirmed - Literal (136-140), Step (147-156) and PatternProof with facts, predecessors and inference_nodes (172-178) are in place.rs as described. public_steps at core human.rs 530-569 drops houses and roles.

### P3 - The internal step record
- **Source:** emieks/pencil-puzzles, crates/core/src/human.rs (lines 27-50), MIT
- **Kind:** adapt
- **What it does:** `HumanStep` holds `technique`, `level`, `kind` (Bookkeeping or Skill), `support` (every variable the pattern needs), `units` (house indices), `changes` (variable and keep-mask), `premises` (candidate snapshots), `depends_on` (step indices), `proof_nodes` and `places` (`Option<(usize, u16)>`). Roles are not represented anywhere. The fish code in crates/genres/sudoku/src/human.rs (lines 393-463) puts the cells of the base units into `support` and does not say which cells are covers. That is the gap that matters for a highlight.
- **Excerpt:**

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

- **Shaped for us:** `crates/engine/src/step.rs` gets `pub struct Step { pub technique: Technique, pub pattern: Vec<PatternCell>, pub houses: Vec<House>, pub removes: Vec<Removal>, pub places: Option<Placement>, pub depends_on: Vec<StepIndex> }`, with `pub struct PatternCell { pub cell: Cell, pub role: Role, pub candidates: Candidates }`. Keep the candidate snapshot on each pattern cell, because design.md §4 says the shell shows the engine's own candidates in the cells a hint cites. `proof_nodes` is dropped unless we keep a size measure for the audit log.
- **Risks:** Storing the snapshot on every cell costs memory per step. That is fine at 9x9, but it is a choice, not a free copy. `premises` and `support` are two lists that pencil keeps in step; we would keep one.
- **Verified:** confirmed - the excerpt is the HumanStep struct at core human.rs 27-50 (text verbatim). The fish code at sudoku human.rs 393-463 builds support from the base lines and does not record covers as roles.

### P4 - The candidate step builder
- **Source:** emieks/pencil-puzzles, crates/core/src/human.rs (lines 100-128), MIT
- **Kind:** copy
- **What it does:** `Candidates::step` drops every change that removes nothing (line 107). It returns `None` when no change is left, so a technique cannot report an empty step. It sorts the changes, adds the changed cells to the support, sorts and de-duplicates the support, and copies the masks it read as premises. Each technique reports only what it actually removes.
- **Excerpt:**

```rust
    pub fn step(
        &self,
        technique: &'static str,
        mut support: Vec<usize>,
        units: Vec<usize>,
        mut changes: Vec<(usize, u16)>,
    ) -> Option<HumanStep> {
        changes.retain(|&(i, keep)| self.masks[i] & keep != self.masks[i]);
        if changes.is_empty() {
            return None;
        }
        changes.sort_unstable();
        support.extend(changes.iter().map(|&(i, _)| i));
        support.sort_unstable();
        support.dedup();
        let premises = support.iter().map(|&i| (i, self.masks[i])).collect();
        Some(HumanStep {
            technique,
            level: self.level,
            kind: self.kind,
            proof_nodes: support.len() as u32,
            support,
            units,
            changes,
            premises,
            depends_on: Vec::new(),
            places: None,
        })
    }
```

- **Shaped for us:** `crates/engine/src/technique/mod.rs` gets `fn build(technique: Technique, pattern: Vec<PatternCell>, houses: Vec<House>, removes: Vec<Removal>) -> Option<Step>`, with the same rule: drop removals that remove nothing, return `None` if none remain, sort removals by cell then digit. Our removals are `(Cell, Digit)` pairs, so the bit test becomes a `Candidates` test.
- **Risks:** The MIT notice must travel with this function. The function stays under our 40-line limit as written.
- **Verified:** confirmed - the excerpt is Candidates::step in core human.rs (signature at 100, the retain filter at 107, the rest as quoted).

### P5 - The policy order: 21 entries, bookkeeping first
- **Source:** emieks/pencil-puzzles, crates/genres/sudoku/src/human.rs (lines 893-941), MIT
- **Kind:** adapt
- **What it does:** A static array of 21 `Technique` entries, each with an id, a level and a kind, in this order: `peer_elimination` (Bookkeeping), `hidden_single`, `naked_single` (both Easy); `locked_candidates`, `naked_pair` (Medium); `hidden_pair`, `naked_triple`, `hidden_triple`, `naked_quad`, `hidden_quad` (Hard); `x_wing`, `swordfish`, `turbot_family`, `xy_wing`, `xyz_wing`, `w_wing`, `simple_coloring`, `jellyfish`, `extended_coloring`, `x_chain`, `xy_chain` (Expert). The first finder that makes progress wins, and every family is exhausted before the next is tried.
- **Excerpt:**

```rust
/// Policy order: bookkeeping, hidden then naked singles, then each family
/// in turn. Every family is exhausted before the next is considered.
static TECHNIQUES: [Technique<Grid>; 21] = [
    entry("peer_elimination", Easy, Bookkeeping, |p| {
        Engine::new(p).bookkeeping()
    }),
    entry("hidden_single", Easy, Skill, |p| {
        Engine::new(p).hidden_singles()
    }),
    entry("naked_single", Easy, Skill, |p| {
        Engine::new(p).naked_singles()
    }),
    entry("locked_candidates", Medium, Skill, |p| {
        Engine::new(p).locked()
    }),
    entry("naked_pair", Medium, Skill, |p| {
        Engine::new(p).subsets(2, false)
    }),
    entry("hidden_pair", Hard, Skill, |p| {
        Engine::new(p).subsets(2, true)
    }),
    entry("naked_triple", Hard, Skill, |p| {
        Engine::new(p).subsets(3, false)
    }),
    entry("hidden_triple", Hard, Skill, |p| {
        Engine::new(p).subsets(3, true)
    }),
    entry("naked_quad", Hard, Skill, |p| {
        Engine::new(p).subsets(4, false)
    }),
    entry("hidden_quad", Hard, Skill, |p| {
        Engine::new(p).subsets(4, true)
    }),
    entry("x_wing", Expert, Skill, |p| Engine::new(p).fish(2)),
    entry("swordfish", Expert, Skill, |p| Engine::new(p).fish(3)),
    entry("turbot_family", Expert, Skill, |p| Engine::new(p).turbot()),
    entry("xy_wing", Expert, Skill, |p| Engine::new(p).wings(false)),
    entry("xyz_wing", Expert, Skill, |p| Engine::new(p).wings(true)),
    entry("w_wing", Expert, Skill, |p| Engine::new(p).w_wing()),
    entry("simple_coloring", Expert, Skill, |p| {
        Engine::new(p).coloring(6, false)
    }),
    entry("jellyfish", Expert, Skill, |p| Engine::new(p).fish(4)),
    entry("extended_coloring", Expert, Skill, |p| {
        Engine::new(p).coloring(12, true)
    }),
    entry("x_chain", Expert, Skill, |p| Engine::new(p).x_chain(3)),
    entry("xy_chain", Expert, Skill, |p| Engine::new(p).xy_chain(6)),
];
```

- **Shaped for us:** `crates/engine/src/technique/mod.rs` gets `pub enum Technique { PeerElimination, HiddenSingle, NakedSingle, Pointing, Claiming, NakedPair, HiddenPair, NakedTriple, HiddenTriple, NakedQuad, HiddenQuad, XWing, Swordfish, XyWing }` with `pub const fn kind(self) -> Kind` (only `PeerElimination` is `Bookkeeping`) and a `pub const POLICY: &[Technique]` in the order above. Our level for each entry is data (design.md D16), not this table's `Difficulty`. Pencil's `locked_candidates` reports as `pointing` or `claiming` in the step, so we keep those as two variants.
- **Risks:** Pencil's Expert tier holds everything from X-Wing up. Our design's level 7 and level 8 split (X-Wing with triples and quads at level 7; XY-Wing and Swordfish at 8) is ours, not pencil's, so the level table is ours to set. Chains and colouring are outside our first five stages and need not be copied.
- **Verified:** confirmed - the 21 entries, their levels and kinds match sudoku human.rs 895-941 exactly. The first-finder rule matches core `first`, which returns on the first non-empty step.

### P6 - Hidden singles: units in order, digits ascending
- **Source:** emieks/pencil-puzzles, crates/genres/sudoku/src/human.rs (lines 245-283), MIT
- **Kind:** adapt
- **What it does:** For each unit in order (rows, then columns, then boxes), and each digit ascending, it finds the cells of the unit that can still hold the digit. If exactly one can, that cell is the placement. If the cell has other candidates, the step is a hidden single and removes them. If the cell is already a naked single, it is still reported as a hidden single and its peers are cleared (`clear_peers`, lines 196-210), which is the rule that a cell which is both singles counts as hidden. The function stops after the first step when only one is wanted (`push` returns `first_only`).
- **Excerpt:**

```rust
    fn hidden_singles(&self) -> Result<Vec<HumanStep>, BudgetExceeded> {
        let mut steps = Vec::new();
        for (unit, cells) in self.g.units.iter().enumerate() {
            for digit in 0..self.n() {
                self.charge()?;
                let bit = 1 << digit;
                let possible = self.g.unit_bits[unit] & self.digits[digit];
                if count(possible) != 1 {
                    continue;
                }
                let cell = possible.trailing_zeros() as usize;
                let step = if self.masks[cell] != bit {
                    self.step(
                        "hidden_single",
                        cells.clone(),
                        vec![unit],
                        vec![(cell, bit)],
                    )
                    .map(|mut step| {
                        step.places = Some((cell, bit));
                        step
                    })
                } else if !self.placed[cell] {
                    // Already single by elimination but also the only spot in
                    // this unit: a solver sees the hidden single first, so it
                    // is written in here and its peers cleared.
                    self.clear_peers("hidden_single", cell, cells.clone(), vec![unit])
                } else {
                    None
                };
                if let Some(step) = step
                    && self.push(&mut steps, step)
                {
                    return Ok(steps);
                }
            }
        }
        Ok(steps)
    }
```

- **Shaped for us:** `crates/engine/src/technique/singles.rs` gets `pub(crate) fn hidden_single(board: &Board) -> Option<Step>` (our design asks for one step or nothing, design.md §4 Techniques). Houses come from a precomputed `HOUSES: [[Cell; 9]; 27]` and peers from `PEERS: [Candidates; 81]`. The counted-as-hidden rule gets its own fixture test.
- **Risks:** The `Engine` struct and the `Vec` of steps are pencil's shape, not ours; we should not copy the struct. The rule about a cell that is both singles changes the rating's technique list, so it needs a fixture.
- **Verified:** confirmed - the excerpt is hidden_singles (245-283) with clear_peers (197-209) and push returning first_only (185-190) as stated.

### P7 - Naked and hidden subsets, one loop for every size
- **Source:** emieks/pencil-puzzles, crates/genres/sudoku/src/human.rs (lines 351-388), MIT
- **Kind:** adapt
- **What it does:** For each unit it builds a `local` array of candidate masks, a `wide` mask of cells with at least two candidates, and a `pos` table of which unit positions hold each digit. Then it runs over precomputed digit selections of the given size. A naked subset needs its selected cells to hold exactly `size` digits between them, and it removes those digits from the other cells. A hidden subset needs its selected digits to sit in exactly `size` cells, and it removes every other candidate from those cells. Only the first step is kept when only one is wanted.
- **Excerpt:**

```rust
            let chosen = |selection: u16| (0..n).filter(move |&j| selection & (1 << j) != 0);
            for &selection in &self.g.selections[size as usize] {
                self.charge()?;
                let (support, changes) = if hidden {
                    // Every selected digit must occur; a unit with no such digit is contradictory.
                    if selection & !present != 0 {
                        continue;
                    }
                    let positions = chosen(selection).fold(0u16, |p, d| p | pos[d]);
                    if positions.count_ones() != size {
                        continue;
                    }
                    (
                        cells.clone(),
                        chosen(positions)
                            .map(|j| (cells[j], local[j] & selection))
                            .collect(),
                    )
                } else {
                    if selection & !wide != 0 {
                        continue;
                    }
                    let digits = chosen(selection).fold(0u16, |mask, j| mask | local[j]);
                    if digits.count_ones() != size {
                        continue;
                    }
                    let changes = (0..n)
                        .filter(|&j| selection & (1 << j) == 0)
                        .map(|j| (cells[j], local[j] & !digits))
                        .collect();
                    (chosen(selection).map(|j| cells[j]).collect(), changes)
                };
                if let Some(step) = self.step(technique, support, vec![unit], changes)
                    && self.push(&mut steps, step)
                {
                    return Ok(steps);
                }
            }
```

- **Shaped for us:** `crates/engine/src/technique/subsets.rs` gets `pub(crate) fn naked_subset(board: &Board, size: usize) -> Option<Step>` and `hidden_subset` with the same signature. For our first release size is 2 only. A plainer version enumerates cell subsets of each unit with `Candidates` unions, and skips the selection tables. Triples and quads reuse the code. The `chosen` closure becomes a named helper.
- **Risks:** The code is dense: bit positions, a local array and a closure are read together. Rewrite it for readability (the owner's rule is that code should teach). Test it against pencil's output for naked and hidden pairs on the corpus before trusting it.
- **Verified:** confirmed - the excerpt matches sudoku human.rs from `let chosen` (line 351) to the end of the subsets loop. The subsets function spans 317-392.

### P8 - Pruning a trace to the steps one placement depends on
- **Source:** emieks/pencil-puzzles, crates/core/src/human.rs (lines 609-614 and 639-677; lines 615-638 are elided here), MIT
- **Kind:** adapt
- **What it does:** `steps_to_mark` first works out, for each step, which values it settles: a cell that goes from several candidates to one, or the placed digit of a skill step (lines 615-638, elided). It picks the target as the first skill step that settles a value, or else the first step that settles anything. If no skill step writes a value, it moves the target to the earliest settling step on its path. It then walks `depends_on` back from the target (the `path` closure, a `BTreeSet`), and keeps the steps in trace order: all skill steps on the path, plus the target even when it is bookkeeping. Each kept step carries the values it settles.
- **Excerpt:**

```rust
pub fn steps_to_mark(
    trace: &Trace,
    masks: Vec<u16>,
    literal: impl Fn(usize, usize) -> Literal,
    markable: impl Fn(usize, u16) -> bool,
) -> Vec<HintStep> {
// lines 615-638 not quoted: they set each step's settled values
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
    let settles = |k: &usize| !settled[*k].is_empty();
    let all = 0..trace.steps.len();
    let Some(mut target) = all
        .clone()
        .find(|&k| skill(k) && settles(&k))
        .or_else(|| all.clone().find(settles))
    else {
        return Vec::new();
    };
    if !writes && let Some(first) = path(target).into_iter().find(settles) {
        target = first;
    }
    let steps = public_steps(trace, masks, &literal);
    path(target)
        .into_iter()
        .filter(|&k| k == target || skill(k))
        .map(|k| {
            let values = settled[k]
                .iter()
                .map(|&(i, mask)| literal(i, mask.trailing_zeros() as usize))
                .collect();
            HintStep::new(steps[k].clone(), values)
        })
        .collect()
}
```

- **Shaped for us:** `crates/engine/src/hint.rs` gets `fn chain_to(trace: &Trace, marks: &Marks) -> Option<HintChain>` in our names. Keep the `path` closure and the trace-order filter. Drop the `literal` and `markable` closures: there is one genre and one value type, and our `markable` check is "not already marked".
- **Risks:** Read the elided lines 615-638 in `crates/core/src/human.rs` before copying this function. The `let ... && let` chain in the code needs Rust edition 2024 and a toolchain that accepts it (pencil's workspace sets `rust-version = "1.88"`, from the root Cargo.toml).
- **Verified:** confirmed - the excerpt matches core human.rs steps_to_mark (signature 609-614, body 639-677). The comment line `// lines 615-638 not quoted` is an elision marker added by the note, not source text. `writes` is defined in the elided part (615-620). The `if !writes && let` chain is at line 398, and root Cargo.toml has rust-version 1.88.

## Recommended shape for our build

**Decision: option B, write our own 9x9 engine.** Use pencil's step shape, its technique order and `steps_to_mark` as the model, and copy P4 under its MIT notice. Do not vendor the crate.

**Facts behind the decision.**

- **Hint output (Q2).** The public `Step` loses the placed digit (no field for it), the houses (dropped in `public_steps`, crates/core/src/human.rs 530-569) and the pattern roles. Cells survive only as `proof.facts`. Only `hint_steps` (P1) returns a value settled, and that goes through `HintStep.settles` (crates/core/src/place.rs 181-190).
- **Public API (Q1).** `pub fn rate(puzzle: &Puzzle, budget: &Budget) -> Result<Rating, RateError>`, `pub fn rate_with_steps(puzzle: &Puzzle, budget: &Budget) -> Result<(Rating, Vec<Step>), RateError>`, `pub fn hint(puzzle: &Puzzle, answer: &Answer, budget: &Budget) -> Result<Hint, HintError>`, `pub fn hint_steps(puzzle: &Puzzle, answer: &Answer, budget: &Budget) -> Result<Vec<HintStep>, HintError>` and `pub fn generate(options: &GenerateOptions, budget: &Budget) -> Result<Generated, GenerateError>`, all re-exported from crates/genres/sudoku/src/lib.rs. `solve(puzzle: &Puzzle, budget: &Budget) -> Result<Solutions<Answer>, BudgetExceeded>` is the uniqueness check.
- **Genericity (Q5).** Pencil is generic through the `Genre` trait: 6 associated types and 22 functions, two of them with default bodies, in crates/core/src/genre.rs (lines 80-177). Sudoku implements it in 245 lines (crates/genres/sudoku/src/genre.rs). Its engine also carries 4x4 and 9x9 through runtime size (`n`, `MAX_SIZE = 9`, a `OnceLock` grid cache), which a 9x9-only engine does not need.
- **Stability (Q6).** Six tagged releases in one week: v0.1.0 (5 Nov 2026) to v0.5.0 (12 Nov 2026). The changelog marks one **(new ratings)** change for Sudoku, in 0.4.0, which also changed the levels. The repo was created 5 Nov 2026, has 22 stars and 3 open issues: #34 (shell completions), #23 and #24 (Python tests for kakurasu and nurikabe). None concerns Sudoku ratings. The sudoku-related closed issues are #44 (the wrong-mark message, closed 27 Dec) and #25 (a Python test). One author has 41 of the 49 counted contributions.
- **WebAssembly (Q7).** `crates/web` (pencil-puzzles-web, `cdylib` and `rlib`, `wasm-bindgen = "=0.2.105"`) exports one function, `request(source: &str) -> String` (crates/web/src/lib.rs, line 212-213), which takes JSON and returns JSON. `web/build.mjs` builds it with `cargo build --release --target wasm32-unknown-unknown --locked` and then `wasm-bindgen --target web`. The docs give no byte size for the bundle. The only WebAssembly figure is that generation took 1.03 times native time (docs/genres/sudoku.md, Performance).
- **Rating (Q3).** Bookkeeping is `peer_elimination` only. It is skipped in the rating's `techniques` and `steps` (crates/core/src/human.rs `rating`, lines 498-526), so it is not counted.
- **Techniques (Q8).** Pencil has all five first-release techniques under the names `hidden_single`, `naked_single`, `locked_candidates` (reported as `pointing` or `claiming`), `naked_pair` and `hidden_pair`. It also has `naked_triple`, `hidden_triple`, `naked_quad`, `hidden_quad`, `x_wing`, `swordfish`, `xy_wing`, plus the rest of P5. Bookkeeping, the two singles, locked candidates and subsets of every size take about 200 lines of Rust together (crates/genres/sudoku/src/human.rs, lines 196-391).
- **Gates.** Pencil's code breaks our own gates in places. `path.last().unwrap()` appears in `x_chain_from` (line 606) and `xy_chain_from` (line 684). `Profile::analyze` takes six arguments after `self`. `x_chain_from` and `xy_chain_from` take six. `coloring` runs from line 768 to 872, which is 105 lines. Its human.rs is 964 lines in core and 1424 in Sudoku, and the Sudoku file has about 1000 lines before its tests.
- **Coverage (tests).** Pencil's Sudoku tests are a corpus test (solutions, ratings and reproduction, tests/corpus.rs), checks, a solver test against brute force on 4x4 and an independent pruning check on 9x9, a generator test, a single hint test for the wrong-mark message, and unit tests in human.rs. Unit tests cover some singles and pairs and the XY-wing premises, but there is no fixture where each technique fires and where it must not. One 9x9 test sweeps random boards and asserts that seven techniques fired (skyscraper, two_string_kite, w_wing, xy_wing, x_wing, x_chain, xy_chain).

**Cost of option A (vendor and extend).**
- Work: vendor crates/core (human.rs 964 lines, place.rs 209, budget.rs 154, rating.rs 93, solutions.rs 36, difficulty.rs 104, and search.rs for `Outcome`, which human.rs imports on line 11, 380 lines), plus the Sudoku parts (human.rs 1424, board.rs 672, model.rs 545, rate.rs 236, genre.rs 245, generate.rs 310 if we keep the generator). About 4,800 lines before pruning, and that is before the step type changes, because roles and placements need edits to the shared core `HumanStep`.
- Risks: we inherit the gate violations above and must fix them in our fork. The ratings are unstable by the project's own words (rating.rs, `score`: "Unstable"), so we would pin them. Our bank is regraded by our own engine anyway (D15), so the pin protects little. The repo is seven weeks old, with one main author.

**Cost of option B (write our own).**
- Work: the five first-release techniques from P5 to P8, types, the hint chain, our own brute-force solver (design.md §4 Uniqueness), and tests. Pencil's first five are about 200 lines of Rust, and ours will be larger because we add roles and typed values. That is an estimate, not a measurement.
- Risks: our own bugs. They are contained by the design's invariant test (no step removes the true digit) and by a one-off comparison against pencil's output on the corpus, run in a throwaway folder outside the workspace.

**Files (option B).**
- `crates/engine/src/lib.rs`: module list, `#![forbid(unsafe_code)]`, workspace lints (design.md §7).
- `crates/engine/src/cell.rs`: `Cell` (0..=80, row-major), `Digit` (1..=9), `Candidates(u16)` with the bit for digit d at `1 << (d - 1)`.
- `crates/engine/src/house.rs`: `House`, `HOUSES: [[Cell; 9]; 27]` (rows, columns, boxes in that order), `PEERS: [Candidates; 81]` (see P6).
- `crates/engine/src/puzzle.rs`: `Puzzle` (givens), parsing of the `sudoku:9x9:` ID and the `grid:` text format from docs/genres/sudoku.md.
- `crates/engine/src/board.rs`: `Board` (masks and placed flags), `apply(&mut self, step: &Step)`, bookkeeping.
- `crates/engine/src/technique/mod.rs`: `Technique`, `Kind`, `POLICY`, `build` (P4).
- `crates/engine/src/technique/singles.rs`: `peer_elimination`, `hidden_single`, `naked_single` (P6).
- `crates/engine/src/technique/locked.rs`: `pointing`, `claiming`.
- `crates/engine/src/technique/subsets.rs`: `naked_subset`, `hidden_subset` (P7). Triples and quads reuse them.
- `crates/engine/src/step.rs`: `Step`, `PatternCell`, `Role`, `Removal`, `Placement`, `StepIndex`, `House` (P2, P3).
- `crates/engine/src/trace.rs`: `Trace`, `grade`, the policy loop (P5 policy, lines 445-482 of crates/core/src/human.rs as the model).
- `crates/engine/src/hint.rs`: `next_placement`, `chain_to` (P1, P8).
- `crates/engine/src/solver.rs`: our brute-force solver with a solution count capped at two. Used by bankgen and tests only.
- `crates/engine/tests/techniques.rs`: one board where each technique fires and one where it must not (design.md §7 testing ladder, step 1).
- `crates/engine/tests/invariant.rs`: on random puzzles, no step removes the true digit (ladder step 2).
- `crates/engine/tests/hint.rs`: a hint always ends in a placement, the placement is correct, and the chain justifies it (ladder step 3).
- A throwaway spike folder outside the workspace that pins `pencil-puzzles-sudoku` at 0.5.0 and grades our two measured grids. It is not a gate: design.md §7 leaves a second Sudoku crate behind on purpose.

**Types (ours, to start from; not compiled).**

```rust
// crates/engine/src/technique/mod.rs
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Technique {
    PeerElimination,
    HiddenSingle,
    NakedSingle,
    Pointing,
    Claiming,
    NakedPair,
    HiddenPair,
    NakedTriple,
    HiddenTriple,
    NakedQuad,
    HiddenQuad,
    XWing,
    Swordfish,
    XyWing,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind { Bookkeeping, Skill }

// crates/engine/src/house.rs
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum House { Row(u8), Column(u8), Block(u8) }

// crates/engine/src/step.rs
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role { Member, Pivot, Pincer, Base, Cover }

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PatternCell { pub cell: Cell, pub role: Role, pub candidates: Candidates }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Removal { pub cell: Cell, pub digit: Digit }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Placement { pub cell: Cell, pub digit: Digit }

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct StepIndex(pub u16);

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Step {
    pub technique: Technique,
    pub pattern: Vec<PatternCell>,
    pub houses: Vec<House>,
    pub removes: Vec<Removal>,
    pub places: Option<Placement>,
    pub depends_on: Vec<StepIndex>,
}

// crates/engine/src/hint.rs
pub struct HintChain { pub steps: Vec<Step>, pub settles: Placement }

pub enum Hint { Solved, Next(HintChain), Stuck }

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HintError { Budget, Marks(MarkError) }   // MarkError: a mark outside 1..=9 or a bad cell

pub fn next_placement(puzzle: &Puzzle, marks: &Marks, budget: &mut Budget) -> Result<Hint, HintError>;

// crates/engine/src/trace.rs
pub struct Grade { pub hardest: Level, pub counts: BTreeMap<Technique, u32> }  // skill steps only

pub fn grade(puzzle: &Puzzle, budget: &mut Budget) -> Result<Grade, GradeError>;

// crates/engine/src/budget.rs: a plain counter, not Cell (design.md §3, no hidden mutability)
pub struct Budget { remaining: u64 }
impl Budget {
    pub fn new(operations: u64) -> Self;
    pub fn spend(&mut self, operations: u64) -> Result<(), BudgetExceeded>;
}
```

**Configuration values.**
- Policy order (`POLICY`): PeerElimination (bookkeeping), HiddenSingle, NakedSingle, Pointing, Claiming, NakedPair, HiddenPair, NakedTriple, HiddenTriple, NakedQuad, HiddenQuad, XWing, Swordfish, XyWing. Pencil's order is in P5, and it is the same as ours up to HiddenPair. Pencil's wings and chains come later and are not in our first releases.
- First release: `HiddenSingle`, `NakedSingle`, `Pointing`, `Claiming`, `NakedPair`, `HiddenPair`, and `PeerElimination` for bookkeeping. Levels come from `levels.toml` (design.md D16), not from this file.
- Hint budget: to be measured on the phone. Pencil's web app allows each request 100 million operations (CHANGELOG 0.3.0, raised from 50 million). That is pencil's number, not ours.
- Lints and limits: design.md §7 (`clippy.toml`: 40 lines a function, 5 arguments, nesting 4; 300 lines a file, 500 for tests).

**Tests to build with it.** Design.md §7 ladder, in this order: technique fixtures, the invariant on random puzzles checked against the brute-force solution, hint chains, reducer scenarios, bank validation (compare with the published rating, from the public bank, not pencil). The pencil oracle is a one-off, not a gate.

## Conflicts with design.md

1. **D26 (what pencil lacks).** The spike note says pencil's public step type "leaves out the cells and houses". That is only half right. Cells do reach the public output, through `proof.facts` (crates/core/src/human.rs, `public_steps`, lines 546-557). Houses are dropped completely, and roles and the placed digit are never present. Correct the note before the spike.
2. **D14 (a hint is a placement).** Pencil's `hint()` (crates/genres/sudoku/src/rate.rs line 141) returns the first skill step, a removal with no placement field. Only `hint_steps` (line 168) gives a value the player can mark, via `settles`. Implement D14 from `hint_steps` (P1), not from `hint`.
3. **§4 "Uniqueness ... never by a hint".** `from_marks` (crates/genres/sudoku/src/rate.rs line 105) calls `solve` on every hint and every `hint_steps`. Pencil breaks this rule, so option B must keep it.
4. **§4 "a digit already marked wrong is treated as an empty cell", and brief.md open question 1.** Pencil refuses the hint: `HintError::InvalidAnswer` names the row and column of the first wrong mark (rate.rs lines 118-123; issue #44 changed the message to row and column). The design and the brief's proposal (say a wrong digit exists, without saying where) both differ. The design says treat as empty; pencil says refuse. We need an owner decision, and the spike should show what each costs the player.
5. **§4 "Each technique is one function: given a board, return the first Step it finds or nothing."** Pencil's finders return every productive step (`Vec<HumanStep>`), with a `first_only` flag to stop early (crates/core/src/human.rs, `Candidates`, lines 52-72). Our design says one step or nothing, which is simpler. Keep ours, and say so in §4.
6. **§4 Grader, "the grade is the hardest technique used plus a count of each."** Pencil's `Rating` has `level`, a total `steps` count, a `techniques` list of names, and a `score` (total proof size, marked "Unstable"). It has no count per technique (crates/core/src/rating.rs, `Rating`). The design's "count of each" needs our own `Grade.counts` (see types above).
7. **§4 Ladder levels 7 and 8.** Pencil puts triples, quads and X-Wing at Hard or Expert and XY-Wing and Swordfish at Expert, with one Expert tier for all of them (docs/genres/sudoku.md, Techniques table). Our level 7 and level 8 split is not pencil's grading. That is fine, because levels are our data (D16), but design.md §4 should say the split is ours, not calibrated against pencil.
8. **§3 "Enums with exhaustive match for techniques" and "no bare integers crossing a function boundary."** Pencil identifies techniques by `&'static str` ids and passes `usize` indices and `u16` masks everywhere (crates/core/src/human.rs, `Technique.id`, line 137; `Trace`, lines 179-194). Option B follows the design, not pencil's style.
9. **§3 "Errors are typed enums. No unwrap, expect or panic outside tests."** Pencil has `unwrap` outside tests at crates/genres/sudoku/src/human.rs lines 606 and 684. Option A would have to fix them.
10. **§7 shape limits (40 lines, 5 arguments, 300-line files).** Pencil violates each one: `coloring` is 105 lines (human.rs lines 768-872), `Profile::analyze` takes six arguments after `self` (crates/core/src/human.rs line 431), and the Sudoku human.rs is 1424 lines. This is a reason to write ours (option B), not to vendor.
11. **§3 "No shared mutable globals."** Pencil's `Grid::of` keeps a `static GRIDS: [OnceLock<Grid>; 3]` cache (crates/genres/sudoku/src/human.rs, line 68). It is written once and then read only, but it is a global. Decide whether that counts, and say so in §3. Our build can avoid the question by building the house and peer tables as `const` data.
12. **§7 "a second sudoku crate as a cross-check" is left behind on purpose.** Using pencil as an oracle is allowed only as the one-off spike in design.md §4 (D26). If it becomes a gate, §7 needs changing.
13. **§3 "Engine ... Pure. No I/O, no clock."** Pencil's `Budget` uses `Cell` and an optional `Arc<AtomicBool>` for cancellation (crates/core/src/budget.rs, lines 29-34 and 54-62). That is pure enough for a count, but the design should say whether a cancel flag is wanted at all on one phone.

## Open questions

1. Wrong marks in a hint: treat as empty (design §4), refuse and name the cell (pencil), or say a wrong digit exists without the cell (brief.md open question 1)? This is the owner's call; the engine will do whichever it is told.
2. Does a hint show the placed digit (D14), or the reasoning only (brief.md open question 2 proposes "explain only")? Pencil's `hint()` returns a removal, not a placement. The chain that settles a value (`hint_steps`) is closer to D14.
3. Which of X-Wing, Swordfish and XY-Wing go at level 7 and which at level 8 (design §4)? Pencil gives them all the same Expert tier, so the split needs the calibration data, which this review did not open.
4. Fish and the roles for them: pencil records only the base cells of a fish, not its covers (crates/genres/sudoku/src/human.rs `fish`, lines 393-463). We need the cover cells with the `Cover` role, and the design should name them. Their highlight is what the hint shows.
5. Is the Rust crate on crates.io? CHANGELOG 0.3.1 says the crates are on crates.io, and release.yml has a "Publish to crates.io" job (line 91). docs/design/framework.md says "The Rust crates are not published". The GitHub files disagree, and crates.io was not checked.
6. MIT notice: the copied parts (P4 and any copied P-excerpt) need the notice kept in the file. Design §7 leaves a licence scan behind, so the notice has to be placed by hand in each file that carries copied code.

## Not verified

- crates.io: whether the crate is published and which versions exist. Only the GitHub files were read.
- WebAssembly bundle size. No byte size was found in the files read. `web/build.mjs` was read; no bundle was built.
- CI status at HEAD. `.github/workflows/ci.yml` was read for the jobs it runs; no run results were checked.
- Pencil's generator (crates/genres/sudoku/src/generate.rs) was read only in its first 50 and last 30 lines. Its `Digger` search and its uniqueness path were not read.
- crates/core/src/search.rs (380 lines) was not read beyond the `Outcome` name it exports. crates/core/src/view.rs, text.rs, id.rs, grid.rs, record.rs and rng.rs were not read. crates/pencil-puzzles/src/registry.rs was searched for names only.
- crates/core/src/rate.rs does not exist in the repo (the GitHub API returned 404). Rating lives in crates/core/src/human.rs and crates/core/src/rating.rs.
- The tests after line 730 of crates/core/src/human.rs and after line 1300 of crates/genres/sudoku/src/human.rs were read only in part.
- The corpus files (corpus/sudoku/*.txt) were not opened, and no rating was run. The benchmark CSV (docs/benchmarks/sudoku.csv) was read as the repo states it; it was not reproduced.
- `web/src/hints.js` was read only for its `hintPages` function, and the web app was not run.
- Design.md §4 cites `calibration.md` for where our two measured grids sit, and brief.md refers to it too. It was not opened, so the level numbers in this file are pencil's own, not checked against our measurements.
- Pencil's licence was read from the GitHub API (MIT) and from LICENSE. No other licence check was made.

## Verification

Checked by reading the pinned commit 2b9d11b (emieks/pencil-puzzles) through the GitHub API: every part's file path, line range and excerpt (whitespace-insensitive substring match), the MIT licence (API and LICENSE), the policy table (21 entries), the Genre trait (6 associated types), crates/genres/sudoku/src/genre.rs (245 lines), sudoku human.rs (1424 lines, unwrap at 606 and 684, coloring 768-872, GRIDS static at 68), Profile::analyze (six arguments after self), the x_chain_from and xy_chain_from arities (six each), crates/web wasm `request` at 212-213, web/build.mjs flags, Cargo rust-version 1.88, the CHANGELOG entries (0.3.0 100 million operations, 0.3.1 crates.io, 0.4.0 new ratings), release.yml line 91, docs/design/framework.md "not published", docs/genres/sudoku.md (1.03 times native), the repo's creation date (5 Nov 2026), stars (22), open issues (#23, #24, #34), #44 closed 27 Dec 2026, #25 closed, contributors (41 of 49), the seven-technique 9x9 test list and the wrong-mark test text.

Corrected (not rewritten in the body, listed here):
- Conflicts 7 and Open question 3: triples and quads are at Hard, not Expert. docs/genres/sudoku.md (Hard: hidden pair, naked and hidden triples and quads) and sudoku human.rs 227-238 agree. Only X-Wing, swordfish, the turbot family, XY and XYZ wings and the rest are Expert.
- Recommended shape, Genre trait: core genre.rs declares 23 functions (text_limits and supports have default bodies), not 22.
- Stability: the v0.5.0 GitHub release is dated 12 Nov 2026 (23:08 UTC); the CHANGELOG heading says 2026-11-13.

Not checked: whether the crate is on crates.io (not queried); the generator (generate.rs) beyond its signature in lib.rs; the `rate` and `rating` bodies (the bookkeeping exclusion at 498-526 is not verified); the bundle size; CI status; calibration and design.md references.
