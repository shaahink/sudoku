# Calibration: how hard her puzzles are

Measured 28 Dec 2026 from the two starting grids visible in the recordings, using
`tools/grade.py`. The grids themselves are in the gitignored `reference/puzzles/`.

## Method

Each grid was transcribed by hand from the first frame of its game, then:

1. Checked by brute force to have exactly one solution.
2. Solved with human techniques tried easiest-first, counting how often each was needed.
3. Cross-checked against the recording: all 12 answers she placed on screen match
   the computed solutions, and the one digit the app marked red does not.

## Result

| | Master | Extreme |
| --- | --- | --- |
| Givens | 23 | 28 |
| Solutions | 1 | 1 |
| Hidden singles | 58 | 52 |
| Naked singles | 0 | 1 |
| Locked candidates | 1 | 2 |
| Naked pair | 0 | 1 |
| Hidden pair | 1 | 0 |
| **Hardest step needed** | **Hidden pair** | **Naked pair** |

## What it says

- **Both levels top out at pairs.** Neither puzzle needs a triple, an X-Wing or
  anything beyond. Almost every step is a hidden single.
- **The two levels are close.** On this sample Master had fewer givens than Extreme
  and a comparable hardest step.
- **This matches the one outside claim found** (Extreme at roughly 22–28 givens with
  intermediate techniques), which until now was unverified.

## What it does not say

Two puzzles is a sample of one per level. It cannot show the spread within a level
or how the app tells Master from Extreme. Ten fresh starting grids per level would.

"Hardest step needed" depends on the order techniques are tried. Another solver may
find a path that swaps one mid-level step for another; it will not find one that
avoids pairs-level reasoning by a wide margin, and it cannot make these puzzles
need more than they do.

## Checked against the public bank

Run 28 Dec 2026 with `tools/bank_check.py`: the first 300 puzzles at each published
rating in the public bank's `hard.txt`, graded with the same `tools/grade.py`. The
bank's ratings come from a different tool (Sukaku Explainer), so this compares two
independent graders. The first 60 puzzles were also checked by brute force: all 60
have exactly one solution.

    python -I tools/bank_check.py tools <path to hard.txt> 300 60

| Published rating | Its meaning there | Our hardest step, of 300 |
| --- | --- | --- |
| 2.6 | Pointing | Locked candidates 268, naked pair 26, hidden pair 6 |
| 2.8 | Claiming | Locked candidates 261, naked pair 30, hidden pair 8, naked triple 1 |
| 3.0 | Naked pair | **Naked pair 274**, hidden pair 23, naked triple 3 |
| 3.2 | X-Wing | **X-Wing 223**, hidden pair 51, naked triple 19, hidden triple 7 |
| 3.4 | Hidden pair | **Hidden pair 276**, X-Wing 19, naked triple 3, hidden triple 2 |
| 3.6 | Naked triple | **Naked triple 276**, X-Wing 24 |
| 3.8 | Swordfish | **Swordfish 265**, XY-Wing 30, hidden triple 5 |
| 4.0 | Hidden triple, or short chains | 248 not solvable with our ladder; XY-Wing 49, swordfish 2, hidden triple 1 |
| 4.2 | XY-Wing, or short chains | **XY-Wing 238**, swordfish 1; 61 not solvable with our ladder |
| 4.4 | XYZ-Wing | 299 not solvable with our ladder |

What it shows:

- **The two graders agree** on the hardest step for 91 to 92 per cent of puzzles at
  3.0, 3.4 and 3.6, and for 74 to 88 per cent at 3.2, 3.8 and 4.2. The differences
  are path order, not errors: both tools solve the puzzle.
- **Ratings 4.0 and 4.4 are no use to us.** They are mostly techniques outside our
  ladder.
- **Her puzzles sit at the gentle end of the pair tier.** Counting every step that
  is not a single as a skill step, hers needed 2 (Master) and 3 (Extreme), each
  with a single pair step.

| Skill steps | 1 | 2 | 3 | 4 | 5 | 6 or more |
| --- | --- | --- | --- | --- | --- | --- |
| Rating 3.0, of 297 pair-tier puzzles | 22 | 35 | 48 | 51 | 36 | 105 |
| Rating 3.4, of 276 pair-tier puzzles | 11 | 17 | 31 | 42 | 44 | 131 |

- Bank puzzles at these ratings average 52 hidden singles and 27 givens; hers had
  58 and 52 hidden singles, 23 and 28 givens. Structurally they are the same kind
  of puzzle.
- Neither of her grids has its clues laid out with 180-degree symmetry. About 62
  per cent of the bank does.

## The four levels

The earlier idea of starting the new levels at wings and chains was too big a jump
from where she plays now. The definitions now in `design.md` §4:

| Level | Hardest step | Skill steps | Bank ratings drawn from | Rough supply |
| --- | --- | --- | --- | --- |
| Master | A naked or hidden pair | 1 or 2 | 3.0, 3.4 | 7,000 |
| Extreme | A naked or hidden pair | 3 to 5 | 3.0, 3.4 | 21,000 |
| Level 7 | A naked triple, hidden triple or X-Wing | any | 3.2, 3.6 | 28,000 |
| Level 8 | An XY-Wing or Swordfish | any | 3.8, 4.2 | 23,000 |

Supply is the sample's share scaled to the bank's count at each rating, so it is an
estimate. Keeping only asymmetric puzzles cuts each by roughly 60 per cent, which
still leaves several times the 500 a level needs.

The Master and Extreme split fits her two puzzles and nothing more. It is the first
thing to retune when more of her starting grids arrive.

## What the engine found (28 Dec 2026)

The Rust engine was run over the same sample once its six techniques existed.

- It agrees with `tools/grade.py` on which puzzles finish and on the hardest
  step, for every puzzle in the 400-puzzle sample and for 3,600 more from the
  public bank (300 at each of 12 ratings).
- Skill-step counts differ on 14 of the 199 sample puzzles that finish.
  `grade.py` tries pointing and claiming together, digit by digit; the engine
  tries all pointing first, as the design says. With `grade.py` reordered to the
  design's order, every per-technique count matched on all 4,000 puzzles. The
  engine's count is the one the level table uses.
- Supply, counted exactly over the 50,000 puzzles rated 3.0 and 3.4, before the
  uniqueness and symmetry filters: Master 7,587, Extreme 21,237. The estimates
  were 7,000 and 21,000.
- Playing the finishable sample puzzles from start to finish by hints gives
  10,729 hints: 10,331 are a single step and the longest chain is nine.
- `bankgen` read all 321,592 puzzles: none malformed, every one with exactly one
  solution. After the uniqueness and symmetry filters the supply is Master 3,048
  and Extreme 8,029, of which 500 each are shipped.
- The 500 shipped per level: Master has one skill step in 177 puzzles and two in
  323; Extreme has three in 163, four in 164 and five in 173. Hidden singles and
  givens are nearly the same in both (median 52 and 53 hidden singles, 27 givens).
  The difference between the levels is mostly locked candidates: pointing plus
  claiming average 0.5 steps a puzzle in Master and 2.6 in Extreme, while pair
  steps average 1.1 and 1.4. Whether that feels like her two levels is hers to say.
