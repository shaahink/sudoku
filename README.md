# Sudoku, built for one player

A Sudoku game for one person who plays the top two levels of Sudoku.com every day
and is tired of everything around the puzzle: ads, events, scores, celebrations.
The same core game with none of that, tuned to how she plays.

**Play it: [sudoku-nine-eta.vercel.app](https://sudoku-nine-eta.vercel.app)**.
On an iPhone, open it in Safari, then Share → Add to Home Screen. It is laid out for
an upright phone, and works offline after the first visit.

| Playing | Repeats in red | A hint | The menu |
| :---: | :---: | :---: | :---: |
| <img src="docs/images/play-light.png" width="190" alt="A game in the light theme, with answers in blue and small grey notes"> | <img src="docs/images/repeats.png" width="190" alt="A game in the dark theme, with a repeated 5 in red"> | <img src="docs/images/hint.png" width="190" alt="A hint that rings one cell and says why 7 goes there"> | <img src="docs/images/menu.png" width="190" alt="The menu: new game, restart, theme, mistakes, repeats in red, hints and records"> |

## What it does

- **Levels.** Master and Extreme, 500 puzzles each. Every puzzle has exactly one
  solution and can be solved by logic alone.
- **Mistakes, three ways:**

  | Mistakes | Repeats in red | What happens |
  | --- | --- | --- |
  | On | | A wrong digit is red. The third ends the game |
  | Off | On | A digit already in its row, column or box is red. Unlimited attempts |
  | Off | Off | Nothing is pointed out. Unlimited attempts |

- **Hints.** Three a game, or none. Each explains the next logical step in words.
- **Notes** that tidy themselves when an answer goes in, undo, erase and restart.
- **A clock** that stops when she leaves, and a page of best times.
- **Dark and light** themes.
- **Saved after every tap**, on the phone. No account, no server, no ads.

## Status

`v0.2.0`, 29 Dec 2026. Next: the [phone checklist](docs/design.md#the-phone-checklist),
then two levels harder than Extreme.

## Find your way around

### Addresses

| What | Where |
| --- | --- |
| The live game | [sudoku-nine-eta.vercel.app](https://sudoku-nine-eta.vercel.app) |
| Builds and checks | [GitHub Actions](https://github.com/shaahink/sudoku/actions) |
| Released versions | [Tags](https://github.com/shaahink/sudoku/tags) |

### Code

| Where | What |
| --- | --- |
| [`crates/engine`](crates/engine) | The solver: grades puzzles and works out hints |
| [`crates/game`](crates/game) | The rules: one function from a state and a command to the next state |
| [`crates/wasm`](crates/wasm) | The thin binding that puts both in the browser |
| [`crates/bankgen`](crates/bankgen) | Picks and grades the puzzles that ship |
| [`shell`](shell) | The TypeScript app: screen, touch, saving, offline, browser tests |
| [`tools`](tools) | The gate, its budgets, and two calibration scripts |

### Documents

| To learn | Read |
| --- | --- |
| What she asked for, and what is still open | [`docs/brief.md`](docs/brief.md) |
| How it is built: decisions, rules, saving, releases | [`docs/design.md`](docs/design.md) |
| How the app she used before behaves | [`docs/reference-app.md`](docs/reference-app.md) |
| How hard the levels are, measured | [`docs/calibration.md`](docs/calibration.md) |
| Grading, generation and iPhone research, with sources | [`docs/research.md`](docs/research.md) |
| Existing projects, and what was worth reusing | [`docs/prior-art.md`](docs/prior-art.md), [`docs/reuse/`](docs/reuse/README.md) |
| Where third-party code and puzzles came from | [`THIRD-PARTY.md`](THIRD-PARTY.md) |
| Instructions for coding agents | [`CLAUDE.md`](CLAUDE.md) |

## Run it

Needs Rust (the version in [`rust-toolchain.toml`](rust-toolchain.toml) installs
itself), Node 24 and PowerShell 7.

```sh
cd shell
npm ci
npm run wasm    # builds the Rust core into shell/pkg
npm run dev     # serves the app
```

Checks, from the repository root:

```sh
pwsh tools/gates.ps1         # format, lints, unit tests
pwsh tools/gates.ps1 full    # the same, plus the release build and browser tests
```

The browser tests need `npx playwright install chromium webkit` once, in `shell`.

## Ground rules

- **Its own game.** Own look, no artwork, branding or puzzles from any other app. The
  puzzles come from a public-domain collection, regraded by this engine.
- **Her brief wins.** Ideas beyond it go to her as options, not into the build.
- **Recordings of her phone never enter git.** `reference/` is ignored for that reason.
