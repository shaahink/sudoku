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

## Proposal for the four levels

The earlier idea of starting the new levels at wings and chains is too big a jump
from where she plays now. A gentler ladder, to be tuned once there are more samples:

| Level | Hardest step a puzzle may need |
| --- | --- |
| Master | Locked candidates, pairs (as now) |
| Extreme | Pairs, with more of them per puzzle (as now) |
| New level 7 | Triples and quads, X-Wing |
| New level 8 | XY-Wing, Swordfish; chains only if the hints can explain them clearly |

Each level also needs a floor: a puzzle that only uses singles does not belong in
level 7 whatever its ceiling.
