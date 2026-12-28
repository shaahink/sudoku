# Third-party material

Every file that carries code or data taken from another project, where it came
from and under which licence (design.md D29). Code is taken only from MIT, BSD
or public-domain sources. Ideas from GPL-family or unlicensed projects are in
`docs/reuse/`, marked idea-only, and no code is taken from them.

| Our file | From | Commit | Licence | What was taken |
| --- | --- | --- | --- | --- |
| `shell/src/touch/touch-layer.css` | choganhq/chogan, `www/lib/chogan.css` | `e00fdc4` | MIT, Copyright (c) 2026 Chogan (choganhq) | The page lock: tap highlight, overscroll, text-size-adjust, the fixed body with selection and callout off |
| `shell/src/touch/touch-layer.css` | medmunds/puzzles-web, `src/puzzle/puzzle-view-interactive.ts` | `24624ba` | MIT, Copyright © 2025–2026 Mike Edmunds | The surface rule: `touch-action` and `user-select` off on the play area |
| `crates/engine/tests/data/bank-sample.txt` | grantm/sudoku-exchange-puzzle-bank, `hard.txt` | `d8c8eba` | Public domain (Unlicense) | 400 puzzles, unchanged: id, givens, published rating |
| `shell/public/bank/master.txt`, `shell/public/bank/extreme.txt` | grantm/sudoku-exchange-puzzle-bank, `hard.txt` | `d8c8eba` | Public domain (Unlicense) | 1,000 puzzles: ids and givens unchanged; the solutions are computed by our engine |
| `crates/game/tests/scenarios/support.rs`, `shell/src/bank/fixed.ts`, test fixtures that use the same grid | grantm/sudoku-exchange-puzzle-bank, `hard.txt` | `d8c8eba` | Public domain (Unlicense) | One puzzle, id `00011fedd787` |

Modelled on, with no code copied: the magnifier guard and the pointer handling
in `shell/src/touch/touch-layer.ts` follow the approach of medmunds/puzzles-web
and MathiasLengler/sudoku (both MIT), described in `docs/reuse/ios-touch.md`.
The hit arithmetic in `shell/src/touch/grid-hit.ts` is ours.

## MIT licence text

Both MIT sources above use this text, with the copyright lines given in the table.

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
