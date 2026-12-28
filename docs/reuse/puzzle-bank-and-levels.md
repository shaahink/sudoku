# The public puzzle bank and how to cut levels from it

Assessed 28 Dec 2026 by reading source through the GitHub API. Nothing was cloned or run.

> Raw material, not the contract. The "Recommended shape" below was written by an agent that saw only this area. Where it differs from `design.md`, `design.md` wins; `README.md` in this folder lists the differences.

Counts and givens figures were computed with awk over the four bank files, downloaded to the operating system temporary folder and not kept. The bank contains 893,916 lines, which matches the brief's figure.

## What we need from this area

- A pre-graded set of puzzles, each with one solution, that bankgen can cut into four levels (Master, Extreme, level 7, level 8) without writing a generator.
- Every shipped puzzle must be explainable by our engine's ladder (design §4, D17). The public rating is a pre-filter and a second opinion, never the final grade.
- Level bands must be defined by the techniques a puzzle needs, not by a rating range alone (D16). A rating value can be shared by two techniques.
- The bank must stay a versioned, pinned input, so a regrade is repeatable (design §4 "the grader is pinned").
- Only public-domain material may be shipped; the bank qualifies. Rating scales from LGPL and GPL tools may be used as facts and ideas only.

## Sources

| Repo | Licence | Commit read | What we may do |
| --- | --- | --- | --- |
| grantm/sudoku-exchange-puzzle-bank | Unlicense text in LICENSE.txt, dedicated to the public domain per README.md (GitHub reports NOASSERTION) | d8c8ebaee0c08c412cfba96af1923dfa61c83317 | Copy the data and the record format. Bundle a bank file in `shell/public/bank/` and cite the source |
| SudokuMonster/SukakuExplainer | LGPL-2.1 (GitHub API; also stated in diuf/sudoku/Settings.java) | bb87070738b6d43571cb34d93c6e167396731770 | Idea-only for code. The rating numbers per technique are facts and are reported here. No code is copied |
| stephenostermiller/qqwing | GPL-2.0 or later (doc/COPYING, README.md). The GitHub licence endpoint returned 404 | 6048c90d84dded879e8e388c4da3da7acf0b5780 | Idea-only. No code is copied, and nothing from it ships |

## Parts

### P1 - Bank data: record format, licence and the four buckets
- **Source:** grantm/sudoku-exchange-puzzle-bank, README.md, LICENSE.txt, easy.txt, medium.txt, hard.txt, diabolical.txt. Licence: Unlicense / public domain
- **Kind:** copy
- **What it does:** Each data file holds one puzzle per line: a 12-character id, 81 digits, and a rating written as one decimal. The README states the buckets: easy below 1.5, medium below 2.5, hard below 5.0, diabolical 5.0 and above. The data set is dedicated to the public domain. Each puzzle is graded by Sukaku Explainer and the puzzles were generated with QQWing (README.md).
- **Excerpt:** (README.md, verbatim)
  ```
       12 bytes of SHA1 hash of the digits string (for randomising order)
       81 bytes of puzzle digits
        4 bytes of rating (nn.n)
        3 bytes of white-space (including the linefeed);
      100 bytes total
  ```
  (easy.txt, first two lines, verbatim)
  ```
  0000183b305c 050703060007000800000816000000030000005000100730040086906000204840572093000409000  1.2
  0001d5d6314e 302401809001000300000000000040708010780502036000090000200609003900000008800070005  1.2
  ```
- **Shaped for us:** Put the parser in `crates/bankgen/src/bank_line.rs`. Store the rating as an integer in tenths (`pub struct Tenths(u16)`, so 2.3 is 23), never as a float. Store the id as the bank's 12-character string, so each puzzle keeps the same identity across regrades. Keep the downloaded files in `crates/bankgen/input/`, which is gitignored (they are about 89 MB together). A download script is preferable to committing them. Only the shipped output goes into `shell/public/bank/`.
- **Risks:** The README's SHA1 claim for the id was not verified. The rating has one decimal place, so two techniques can share a value (see P2 and P3). Whether the bank is a uniform sample of QQWing's output is unknown. Several values hold exactly 25,000 or 6,000 puzzles, which suggests a per-value cap (see table 1). The README does not explain it.
- **Verified:** confirmed - the README excerpt and the two easy.txt lines are verbatim (whitespace aside). The README buckets (<1.5, <2.5, <5.0, >=5.0) match. The id is the first 12 hex characters of the SHA1 of the 81-digit string: checked on the first 2,000 lines, all matched. The 'not verified' note on the SHA1 rule is out of date.

### P2 - Which rating scale the bank uses (Sukaku Explainer's two scales)
- **Source:** SudokuMonster/SukakuExplainer, diuf/sudoku/solver/Rule.java (the rating javadoc has two blocks), diuf/sudoku/Settings.java (`revisedRating`, default 0). Licence: LGPL-2.1
- **Kind:** idea-only
- **What it does:** Sukaku Explainer ships two rating scales for the same techniques. The original scale is used unless a setting selects the revised one. The revised scale moves naked single from 2.3 to 1.6, hidden pair from 3.4 to 2.9, direct hidden triplet from 2.5 to 3.1, and swordfish from 3.8 to 4.0. The bank contains no value 1.6, 2.9 or 3.1, and it contains naked-single 2.3 puzzles (88,000) and direct-hidden-triplet 2.5 puzzles (25,000). Those values only occur on the original scale, so the bank is graded on the original scale. Evidence: the absence of the revised-only values, and the presence of the original-only values. The README does not name the setting. (The lone hidden single's 1.0 is returned on both scales, so its absence says nothing about the scale.)
- **Shaped for us:** Our level table uses the original scale's values, written in tenths in `crates/bankgen/levels.toml` (see the shape section). A comment in that file should say the scale is Sukaku Explainer's original, as read from the bank's values.
- **Risks:** This is inferred from the value set, not from a statement by the bank's maker. The bank's grader version is not recorded anywhere in the repo.
- **Verified:** confirmed - SudokuMonster/SukakuExplainer NakedSingleHint returns 1.6 when revisedRating is 1 and 2.3 otherwise. HiddenSetHint gives pairs 2.9 (revised) or 3.4 (original). DirectHiddenSetHint gives triples 3.1 or 2.5. Locking gives swordfish 4.0 or 3.8. Settings.revisedRating defaults to 0. The bank has no 1.6, 2.9 or 3.1, and it has 2.3 (88,000) and 2.5 (25,000).

### P3 - Rating numbers per technique (the mapping table)
- **Source:** SudokuMonster/SukakuExplainer, diuf/sudoku/solver/rules/HiddenSingleHint.java, NakedSingleHint.java, HiddenSetHint.java, NakedSetHint.java, DirectHiddenSetHint.java, DirectLockingHint.java, LockingHint.java, XYWingHint.java, TurbotFishHint.java, unique/UniqueLoopHint.java, StrongLinksHint.java, and the Rule.java javadoc. Licence: LGPL-2.1
- **Kind:** idea-only
- **What it does:** Each technique returns a fixed number, sometimes varying with its size or region. The numbers below are the original scale. "Code" means the value is returned by that file's getDifficulty. "Doc" means it is only in the Rule.java comment.
  - 1.2: hidden single in a block. 1.5: hidden single in a row or column (HiddenSingleHint.java).
  - 1.7: direct pointing. 1.9: direct claiming (DirectLockingHint.java).
  - 2.0: direct hidden pair. 2.5: direct hidden triplet (DirectHiddenSetHint.java, original branch).
  - 2.3: naked single (NakedSingleHint.java, original branch).
  - 2.6: pointing. 2.8: claiming (LockingHint.java, degree 1).
  - 3.0: naked pair. 3.6: naked triplet. 5.0: naked quad (NakedSetHint.java).
  - 3.4: hidden pair. 4.0: hidden triplet. 5.4: hidden quad (HiddenSetHint.java, original branch).
  - 3.2: X-Wing (LockingHint.java, degree 2). 3.8: swordfish. 5.2: jellyfish (LockingHint.java, original branch).
  - 4.2: XY-Wing. 4.4: XYZ-Wing (XYWingHint.java, flag isXYZ).
  - 4.0, 4.1, 4.2, 4.3: Turbot fish, by the region types of its base and cover sets, with 4.3 as the fallback (TurbotFishHint.java difficulties table and line 269).
  - 4.5 base for unique rectangles and loops, rising with loop size (unique/UniqueLoopHint.java). The code adds 0.3 at ten cells or more and 0.2 at eight or more, so a ten-cell loop reads 5.0, not 4.8. Value 4.8 (13 puzzles) is not explained by this reading.
  - Chains (StrongLinksHint.java `baseRatings`): 4.0 for a two-link fish (skyscraper), 5.4, 5.8, 6.2, 6.6, 7.0, 7.4 for three to eight links, plus 0.1 to 0.3 by suffix. Doc: 5.5 WXYZ-Wing, 5.6 to 6.0 bivalue universal graves, 6.2 aligned pair exclusion and 6.2 to 6.4 VWXYZ-Wing, 7.5 aligned triplet exclusion, and the forcing-chain family at 6.6 to 9.5 (Rule.java javadoc).
- **Shaped for us:** Do not copy this as a table in code. Put our own mapping in `crates/engine/src/techniques.rs` as an exhaustive enum, and keep the published-value set for each level in `crates/bankgen/levels.toml`. The Turbot and chain values (4.0 to 4.3, 5.4 and up) are shared by several techniques, so the bank's value cannot name one technique. Only the grader can.
- **Risks:** Value 4.0 is shared by hidden triplet and by two-link chains. Value 4.2 is shared by XY-Wing and Turbot fish. Value 4.4 may also be shared. Values from 5.4 upward are chain families and fall outside the first release. The unique-loop formula above is read from code, and the mapping of 4.8 is not verified.
- **Verified:** WRONG - the per-technique values and their files match the code (each getDifficulty was read). But the Rule.java javadoc puts the forcing-chain family at 6.5 to 10.0 (dynamic chains (+) at 9.0-10.0, nested forcing chains above 9.5), not 6.6 to 9.5. Also, the original-scale unique-loop branch gives 5.0 for ten cells, so 4.8 is not explained by it. The revised formula gives 4.8 for ten cells, so a mixed-scale source is possible; this is unverified.

### P4 - A puzzle's rating is its hardest step (and the grader's batch setting)
- **Source:** SudokuMonster/SukakuExplainer, diuf/sudoku/solver/Solver.java (`analyseDifficulty`, and the `SmallestHintsAccumulator` class near lines 98 to 118). Licence: LGPL-2.1
- **Kind:** idea-only
- **What it does:** The solver repeatedly applies the easiest available step and keeps the largest step difficulty it has used. The puzzle's rating is that maximum. A batch setting changes which steps are taken together, so the same puzzle can be graded differently under different settings. The bank's setting is not recorded.
- **Shaped for us:** Our grader (design §4) does the same max. It also records a count of each technique, which Sukaku Explainer's rating does not give. Keep the grader's ordering fixed and version it. Record the grader version in `bank.json` for each output level.
- **Risks:** The exact method that produced the bank's rating was not confirmed. The batch setting the bank used is unknown.
- **Verified:** confirmed - SukakuExplainer Solver.java analyseDifficulty (line 584) is a bounded analyser that keeps the largest rule difficulty seen (lines 628-637). The batch rating path is getBatchDifficulty (927) with SmallestHintsAccumulator (99-123) and the batchSolving setting (113).

### P5 - How QQWing makes puzzles, and what it leaves out
- **Source:** stephenostermiller/qqwing, src/cpp/qqwing.cpp (`generatePuzzleSymmetry`, `getDifficulty`), src/cpp/qqwing.hpp (`Symmetry` enum, `Difficulty` enum), doc/COPYING, README.md. Licence: GPL-2.0 or later
- **Kind:** idea-only
- **What it does:** It fills a random complete grid, then tries removing clues one at a time in shuffled order, keeping each removal only while the puzzle still has one solution. With symmetry set to none, it rolls back squares that were filled by logic rather than by guessing. The symmetry option can be none, rotate 90, rotate 180, mirror, flip or random: each removal is mirrored to a matching position. Its own difficulty labels (simple, easy, intermediate, expert) come from which technique counts are non-zero. They are a different scale from Sukaku Explainer's.
- **Shaped for us:** Nothing is generated on the phone (D15), and QQWing is not in our build. The useful fact for us is that, with no symmetry, its puzzles are minimal: every clue is needed for uniqueness. Expect that property in the bank's unsymmetric lines and not necessarily in the symmetric ones.
- **Risks:** The symmetry option the bank's maker used is not recorded. Measured here: 61.9 per cent of bank lines have an exact 180-degree rotational clue pattern (553,772 of 893,916). That is far above what random placement would give, so the bank was generated with a symmetry option, or with a process that favours it. The other symmetry types were not measured. QQWing's Bugzilla was not read, so known defects are not reported.
- **Verified:** confirmed - QQWing enums are NONE, ROTATE90, ROTATE180, MIRROR, FLIP, RANDOM (hpp) and UNKNOWN, SIMPLE, EASY, INTERMEDIATE, EXPERT. rollbackNonGuesses runs only when symmetry is NONE (qqwing.cpp 355-361). The removal loop backs out a clue and counts solutions. Labels come from technique counts (215-225). The licence is GPL-2.0 or later (README and COPYING). The GitHub licence endpoint returned 404, as stated.

## Recommended shape for our build

Files to create:

- `crates/bankgen/input/` (gitignored): `hard.txt` and `diabolical.txt`, downloaded from the bank's raw URLs.
- `crates/bankgen/levels.toml`: level data (D16). Values are published ratings in tenths, on Sukaku Explainer's original scale.
- `crates/bankgen/src/main.rs`: CLI `bankgen --levels crates/bankgen/levels.toml --bank crates/bankgen/input/hard.txt --out shell/public/bank/`.
- `crates/bankgen/src/bank_line.rs`: `pub struct Tenths(pub u16)`, `pub struct BankRecord { pub id: String, pub puzzle: Puzzle, pub published: Tenths }`, `pub fn parse_line(line: &str) -> Result<BankRecord, BankError>`.
- `crates/bankgen/src/select.rs`: `pub fn select(level: &LevelSpec, records: impl Iterator<Item = BankRecord>, grader: &Grader, n: usize) -> Vec<Selected>`.
- `crates/bankgen/src/write.rs`: `pub fn write_level(path: &Path, rows: &[Selected]) -> io::Result<()>` and `bank.json`.
- `crates/engine/src/grade.rs`: `pub fn grade(p: &Puzzle) -> Grade`, where `Grade { hardest: Technique, counts: [u8; N] }`. This is the same grader the hints use (design §3, the bankgen dependency).
- `shell/src/bank/load.ts`: one module that reads `shell/public/bank/<level>.txt` and returns rows. Nothing else reads the bank.
- `shell/public/bank/master.txt`, `extreme.txt`, `level7.txt`, `level8.txt`, and `shell/public/bank/bank.json`.

Level table (`crates/bankgen/levels.toml`), starting values:

```toml
# published values in tenths, Sukaku Explainer original scale (see P2)
[master]
published = [26, 28, 34]     # pointing, claiming, hidden pair ceiling
allowed = ["hidden_single", "naked_single", "locked_candidates", "naked_pair", "hidden_pair"]
floor = "locked_candidates"  # at least one pointing or claiming step
ceiling = "hidden_pair"
count = 500

[extreme]
published = [30]             # naked pair
allowed = ["hidden_single", "naked_single", "locked_candidates", "naked_pair", "hidden_pair"]
floor = "naked_pair"
ceiling = "naked_pair"
min_pairs = 2                # proposed: more pairs per puzzle (untested)
count = 500

[level7]
published = [32, 36, 40]     # X-Wing, naked triplet, hidden triplet / two-link chain
allowed = ["...master ladder...", "x_wing", "naked_triplet", "hidden_triplet", "naked_quad", "hidden_quad"]
floor = "x_wing"
ceiling = "hidden_triplet"
count = 500

[level8]
published = [38, 42, 44]     # swordfish, XY-Wing / Turbot / kites, XYZ-Wing
allowed = ["...level7 set...", "swordfish", "xy_wing", "xyz_wing"]
floor = "swordfish"
ceiling = "xyz_wing"
count = 500
```

Thresholds are starting values, not tuned. The `allowed` sets are the real filter. Every band is a set of values, not a range, because 3.2 (X-Wing) sits between naked pair and hidden pair.

Numbers for `bankgen`: the grader is `grade()` from `crates/engine`, pinned by version and recorded in `bank.json` with the bank's commit `d8c8eb...`.

## Conflicts with design.md

1. **§4 Ladder and D16 (levels as data):** The ladder "level 7 above Master, level 8 above that" is not a rating order. On Sukaku Explainer's scale, X-Wing (3.2) sits below hidden pair (3.4), and swordfish (3.8) below hidden triplet (4.0). A level must be defined by the techniques its puzzles need (`allowed`, `floor`, `ceiling`), and the published rating can only pre-filter. Recommend stating this in §4.
2. **Calibration (calibration.md) against the level names:** On the published scale Master's measured puzzle has a hardest step of hidden pair (3.4), and Extreme's has naked pair (3.0). So the puzzle named Master is rated harder than the one named Extreme. The brief and design imply Extreme is the harder level. Either the names are not about difficulty, or two samples misread the levels. Decide this before the bands are fixed (see open questions).
3. **D15, "some rating bands hold only a few hundred puzzles":** Under-states the thin end. Value 4.8 holds 13 puzzles, 6.1 holds 2 and 9.3 holds 1. The bands this design uses are not that thin: 3.8 (swordfish) holds 3,320 and 4.4 holds 25,000, but 4.4 is shared with other techniques. Recommend the wording in D15 say "some values hold a handful".
4. **§7 bank validation, step 5 ("our grade is compared with the published rating"):** Equality does not work, because one published value can name more than one technique (4.0, 4.2, 5.4). Compare band membership (the value's technique set from P3) with our grade, not the two numbers.
5. **§4 "bankgen does not generate" (D15):** Consistent. QQWing puzzles are minimal and about 62 per cent rotationally symmetric. Our own generator is out of scope for the first release.

## Table 1 - The bank by published rating (all four files)

Counts are of puzzles, across easy.txt, medium.txt, hard.txt and diabolical.txt. The total is 893,916.

| Rating | Puzzles | File |
| --- | --- | --- |
| 1.2 | 100000 | easy |
| 1.5 | 88643 | medium |
| 1.7 | 88000 | medium |
| 2.0 | 88000 | medium |
| 2.3 | 88000 | medium |
| 2.5 | 25000 | hard |
| 2.6 | 29116 | hard |
| 2.8 | 25000 | hard |
| 3.0 | 25000 | hard |
| 3.2 | 25000 | hard |
| 3.4 | 25000 | hard |
| 3.6 | 7511 | hard |
| 3.8 | 3320 | hard |
| 4.0 | 25000 | hard |
| 4.1 | 25000 | hard |
| 4.2 | 25000 | hard |
| 4.3 | 25000 | hard |
| 4.4 | 25000 | hard |
| 4.5 | 25000 | hard |
| 4.6 | 6095 | hard |
| 4.7 | 537 | hard |
| 4.8 | 13 | hard |
| 5.0 | 536 | diabolical |
| 5.2 | 391 | diabolical |
| 5.4 | 6000 | diabolical |
| 5.5 | 6000 | diabolical |
| 5.6 | 6000 | diabolical |
| 5.7 | 6000 | diabolical |
| 5.8 | 65 | diabolical |
| 5.9 | 37 | diabolical |
| 6.0 | 11 | diabolical |
| 6.1 | 2 | diabolical |
| 6.2 | 661 | diabolical |
| 6.3 | 6000 | diabolical |
| 6.4 | 6000 | diabolical |
| 6.6 | 5346 | diabolical |
| 6.7 | 6000 | diabolical |
| 6.8 | 6000 | diabolical |
| 6.9 | 6000 | diabolical |
| 7.0 | 4822 | diabolical |
| 7.1 | 9404 | diabolical |
| 7.2 | 8945 | diabolical |
| 7.3 | 6000 | diabolical |
| 7.4 | 1700 | diabolical |
| 7.5 | 575 | diabolical |
| 7.7 | 874 | diabolical |
| 7.8 | 2497 | diabolical |
| 7.9 | 732 | diabolical |
| 8.0 | 236 | diabolical |
| 8.1 | 10 | diabolical |
| 8.2 | 2030 | diabolical |
| 8.3 | 6000 | diabolical |
| 8.4 | 6000 | diabolical |
| 8.5 | 3701 | diabolical |
| 8.6 | 308 | diabolical |
| 8.7 | 49 | diabolical |
| 8.8 | 768 | diabolical |
| 8.9 | 2190 | diabolical |
| 9.0 | 1620 | diabolical |
| 9.1 | 150 | diabolical |
| 9.2 | 20 | diabolical |
| 9.3 | 1 | diabolical |
| **Total** | **893916** | |

Format checks, all run: every line has a 12-character id, an 81-digit field and a one-decimal rating. No id and no puzzle string repeats. Whether the ids are SHA1 digests was not checked.

## Table 2 - Rating value to technique (Sukaku Explainer original scale)

The source for each value is listed in P3. Values 4.0 to 4.3 and 5.4 and above are shared, as marked.

| Value | Technique(s) | Where read |
| --- | --- | --- |
| 1.2 | Hidden single, in a block | HiddenSingleHint.java |
| 1.5 | Hidden single, in a row or column | HiddenSingleHint.java |
| 1.7 | Direct pointing | DirectLockingHint.java |
| 2.0 | Direct hidden pair | DirectHiddenSetHint.java |
| 2.3 | Naked single (original scale) | NakedSingleHint.java |
| 2.5 | Direct hidden triplet | DirectHiddenSetHint.java |
| 2.6 | Pointing | LockingHint.java |
| 2.8 | Claiming | LockingHint.java |
| 3.0 | Naked pair | NakedSetHint.java |
| 3.2 | X-Wing | LockingHint.java |
| 3.4 | Hidden pair | HiddenSetHint.java |
| 3.6 | Naked triplet | NakedSetHint.java |
| 3.8 | Swordfish | LockingHint.java |
| 4.0 | Hidden triplet; also two-link chain (skyscraper) and a Turbot fish case | HiddenSetHint.java, StrongLinksHint.java, TurbotFishHint.java |
| 4.1 | Turbot fish (one region-type case); chain with +0.1 | TurbotFishHint.java, StrongLinksHint.java |
| 4.2 | XY-Wing; also Turbot fish and chain with +0.2 | XYWingHint.java, TurbotFishHint.java |
| 4.3 | Turbot fish fallback (empty region or unusual type) | TurbotFishHint.java |
| 4.4 | XYZ-Wing | XYWingHint.java |
| 4.5 | Unique rectangle or loop (base) | unique/UniqueLoopHint.java |
| 4.6, 4.7 | Unique loops by size | unique/UniqueLoopHint.java |
| 4.8 | Not explained by the code read (13 puzzles) | not verified |
| 5.0 | Naked quad; also unique loop of ten cells or more | NakedSetHint.java, UniqueLoopHint.java |
| 5.2 | Jellyfish | LockingHint.java |
| 5.4 | Hidden quad; also three-link chain | HiddenSetHint.java, StrongLinksHint.java |
| 5.5 to 6.4 | Chain families, WXYZ-Wing, bivalue universal grave, VWXYZ-Wing (Rule.java javadoc; chain base ratings in StrongLinksHint.java) | Rule.java, StrongLinksHint.java |
| 6.5 and up | Longer chains, forcing chains, dynamic and nested chains (Rule.java javadoc) | Rule.java |

**Which scale the bank uses:** the original one. Evidence: the bank holds naked single at 2.3 (88,000 puzzles), which is original only, and holds none of 1.0, 1.6, 2.9 or 3.1, which the revised scale would produce (P2).

## Table 3 - Which bank values match her Master and Extreme

Her two measured puzzles, from calibration.md: Master has hidden pair as its hardest step, and Extreme has naked pair.

- **Master, hardest step hidden pair:** value 3.4, 25,000 puzzles. The band proposed for Master (value set 2.6, 2.8, 3.4) holds 79,116 puzzles.
- **Extreme, hardest step naked pair:** value 3.0, 25,000 puzzles.

On this scale her Master sits above her Extreme. Table 3 shows the inversion, and it is the main open question.

## Table 4 - Proposed bands for the four levels

Each band is a set of published values. The engine grade then decides membership.

| Level | Published values (tenths) | Puzzles in bank by value | Puzzles | File |
| --- | --- | --- | --- | --- |
| Master | 2.6, 2.8, 3.4 | 29,116 + 25,000 + 25,000 | 79,116 | hard |
| Extreme | 3.0 | 25,000 | 25,000 | hard |
| Level 7 | 3.2, 3.6, 4.0 | 25,000 + 7,511 + 25,000 | 57,511 | hard |
| Level 8 | 3.8, 4.2, 4.4 | 3,320 + 25,000 + 25,000 | 53,320 | hard |

Level 7 could also take the quads at 5.0 (536 puzzles) and 5.4 (6,000 puzzles, shared with three-link chains). Those live in diabolical.txt and are thin.

Supply is thinnest for level 8 where it matters: the swordfish value 3.8 has 3,320 puzzles, and each value at 4.2 and 4.4 is shared with other techniques. Master and Extreme have ample supply, but Extreme is a single value, so any rule that adds pair counts is applied after the grade.

## Table 5 - Givens within the bands

Givens are the non-zero digits of the 81-character field.

| Band | Puzzles | Min | 5th | Median | 95th | Max | Mean |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Master (2.6, 2.8, 3.4) | 79,116 | 20 | 25 | 28 | 32 | 37 | 27.6 |
| Extreme (3.0) | 25,000 | 21 | 25 | 28 | 32 | 37 | 27.6 |
| Level 7 (3.2, 3.6, 4.0) | 57,511 | 21 | 25 | 28 | 32 | 40 | 28.1 |
| Level 8 (3.8, 4.2, 4.4) | 53,320 | 22 | 25 | 28 | 32 | 40 | 28.0 |

Per value, the mean givens are: 2.6, 27.9; 2.8, 27.6; 3.0, 27.6; 3.2, 27.9; 3.4, 27.2; 3.6, 27.3; 3.8, 28.0; 4.0, 28.5; 4.2, 28.2; 4.4, 27.8.

Her two measured puzzles: 23 givens for Master sits low. The Master band holds 275 puzzles at exactly 23 (0.35 per cent) and 322 at 23 or fewer (0.41 per cent). 28 givens for Extreme sits at the mode, with 7,022 of 25,000 (28 per cent). The bands do not separate on givens, so givens should not be a band criterion.

## Table 6 - Symmetry of the bank (a fact measured, not code)

61.9 per cent of all lines (553,772 of 893,916) have an exact 180-degree rotational pattern of clues. The share is similar in every band: for the values with thousands of puzzles it runs from about 49 to 78 per cent. Her two puzzles' symmetry was not checked: their grids are in `reference/`, which this review was told not to open.

## Q6 - QQWing's puzzles against a commercial app

- With no symmetry, QQWing's removal pass leaves a minimal puzzle: each remaining clue is needed for uniqueness (P5). With a symmetry option, a clue may be needed only together with its mirror, so the result is minimal only under mirrored removals.
- About 62 per cent of the bank's clue patterns are exactly 180-degree rotationally symmetric. Which symmetry option the bank's maker used is unknown, and the other 38 per cent are not symmetric in that way.
- Commercial apps are not in scope here, so no comparison of their habits is claimed.
- Known quirks: none found in the source read. QQWing's bug tracker was not read.

## Q7 - Selection procedure for bankgen

1. **Read.** Stream `crates/bankgen/input/hard.txt` (321,592 lines, 32.2 MB). The four proposed bands (2.6 to 4.4) are all in this one file. Only the quad options need `diabolical.txt`.
2. **Parse.** `parse_line`. Reject any line that does not have a 12-character id, 81 digits and a one-decimal rating. Count rejects.
3. **Filter by published value.** Keep the line only if its published value is in the level's set (table 4).
4. **Check uniqueness.** Our brute-force solver counts solutions up to two. Keep only puzzles with exactly one.
5. **Regrade.** `grade()` from `crates/engine`. Keep the puzzle only if its hardest technique is in `allowed`, it reaches `floor`, and for Extreme it has at least `min_pairs` pair steps.
6. **Dedupe.** By id and by puzzle string. The full bank has no duplicates of either.
7. **Keep N.** Take the first N in file order. The bank's order is already random by id (README), and first-N keeps the run repeatable. Record N and the grader version.
8. **Write.** `shell/public/bank/<level>.txt`, and `bank.json` with the level, count, grader version, and the bank commit `d8c8eb...`.

File format (proposed): one line per puzzle, `<id> <81 puzzle digits> <81 solution digits> <hardest technique code>`, with spaces between fields and a line feed at the end. The solution is stored so the shell can check a mistake without the engine. The technique code is a short string such as `NP` or `HP`.

Size estimate for 500 puzzles per level: 12 + 1 + 81 + 1 + 81 + 1 + 2 + 1 = 180 bytes a line, so about 90 KB a level. Four levels make about 360 KB uncompressed. Not measured: the gzip size, which Vercel serves.

## Q8 - Why the published rating and a fixed-path grade can disagree

1. **Different technique sets.** Sukaku Explainer has dozens of techniques, including chain families. Our ladder has about five at first. A puzzle that needs an unsupported technique is not gradable by us, which is a rejection, not a different grade.
2. **Shared values.** Value 4.0, 4.2 and 5.4 each name more than one technique (table 2), so the published number cannot tell them apart.
3. **Naming and region dependence.** Hidden single is 1.2 in a block and 1.5 otherwise. Pointing versus claiming depends on the region type. Our engine may classify the same pattern under a different name.
4. **Ordering.** The grade is a max over the steps taken. Which step is taken first when several apply can change which steps appear on the path, so the max can differ.
5. **Scale.** The revised and original scales give different values for the same technique (P2). Any version mismatch changes the grade.
6. **Batch setting.** Sukaku Explainer's batch mode changes which steps are taken together (P4), and the bank's setting is unknown.
7. **Candidate removal.** Engines that recompute candidates from scratch, rather than removing them, can find different steps. Design §4 forbids the first, so this disagreement should not arise in ours.

## Open questions

1. **Which of her puzzles is harder, by our rule?** The published scale puts her Master above her Extreme (table 3). Decide whether the level names follow difficulty or something else, before bands are fixed. A sample of ten grids per level (the brief's question 10) would settle the spread.
2. **Should Extreme be "two or more pairs" (calibration's proposal) or one value?** Table 4 uses one value for Extreme. The `min_pairs` rule is untested.
3. **Symmetry of her puzzles.** If her grids are symmetric, a symmetric filter may match her feel. Her grids are in `reference/`, which this review did not open. Check them from the owner's side.
4. **Level 7 quads.** Keep naked and hidden quads in level 7? They live in `diabolical.txt` and are thin.
5. **Level 8 supply.** Swordfish is 3,320 puzzles. Test the engine's grade on a sample before committing to level 8's band.
6. **Grader version pin.** Which grader version ships first, and how is a regrade of the bank triggered?

## Not verified

- The SHA1 claim for the 12-character id, in the README.
- That every bank puzzle has exactly one solution. The uniqueness check is a step in the bankgen procedure, not something this review ran.
- The cause of the per-value counts that cluster at exactly 25,000 or 6,000 puzzles.
- Which symmetry option QQWing was run with for the bank. Only the 180-degree pattern was measured. Other symmetry types were not.
- The bank's Sukaku Explainer batch setting and grader version.
- The value 4.8 (13 puzzles). The code read does not explain it.
- Values from 5.5 upward (WXYZ-Wing, bivalue graves, chain families). They come from the Rule.java javadoc and the StrongLinksHint.java base table, not from each technique's code.
- The gzip size of the shipped bank files.
- `tools/grade.py`, which the calibration used, was not read (it is not in this review's sources).
- The GitHub licence endpoint for qqwing returned 404. Its licence is taken from doc/COPYING and README.md.
- The QQWing Bugzilla, and any known defect in the generator.

## Verification

Checked: README.md and LICENSE.txt (public-domain text) at d8c8eb, with GitHub reporting NOASSERTION; the easy.txt head lines; all four bank files were downloaded at d8c8eb and recounted: 893,916 lines, 0 malformed lines, 0 duplicate ids or puzzle strings. Table 1 (62 rows, counts and file column) matches row for row. The id rule: the first 12 hex characters of the SHA1 of the 81-digit string, checked on 2,000 lines. The 180-degree symmetry count (553,772, 61.9 per cent) matches, and the per-value symmetry range for values with 1,000 or more puzzles is 49.1 to 77.6 per cent. Table 5 givens statistics (min, 5th, median, 95th, max, mean) for all four bands, the 275 and 322 counts at 23 and below, and the 7,022 of 25,000 at 28 for value 3.0 all match. Table 4 totals match. SukakuExplainer rating values for every technique in P3 were read from the source files, along with the Rule.java javadoc, Settings default, Solver batch code, and the LGPL-2.1 licence (API and Settings.java header). QQWing symmetry and difficulty enums, rollback, labels and the removal loop were read; QQWing is GPL-2.0 or later.

Corrected: P3 (the forcing-chain range runs to 10.0, and the 4.8 note is open as described above). The SHA1 item in Not verified is now verified. P4 is clarified: analyseDifficulty is a bounded analyser, while the batch path is getBatchDifficulty.

Not checked: calibration.md, so Table 3, Conflicts 2 and Open question 1 (her Master and Extreme puzzles) are unverified; the batch setting and grader version used for the bank; whether every bank puzzle has exactly one solution (not run); the chain-family code beyond the base-rating and suffix lines; the 4.8 explanation (see P3).
