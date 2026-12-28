# The parts bin

Seven files, one per area, written 28 Dec 2026 by agents that read the source of
other open-source projects through the GitHub API. Nothing was cloned or run. Two
further agents then reopened every cited file to check each part.

**`design.md` is the contract. These files are raw material.** Each one ends in a
"Recommended shape for our build" written by an agent that saw only its own area,
so the seven do not agree with each other. `design.md` draft 4 reconciled them.
Where they differ, `design.md` wins, and the differences are listed below.

## What is in each file

| File | Use it for | Parts |
| --- | --- | --- |
| `ios-touch.md` | The CSS page lock, the magnifier guard, pointer handling, hit areas, sizing | 8 |
| `input-model.md` | How other apps enter digits and notes; a tap-count comparison of her four options | 8 |
| `rust-ts-boundary.md` | The binding crate, the build command, loading WebAssembly under Vite | 8 |
| `offline-updates-saving.md` | The service worker, the update flow, the save format, old-save fixtures | 8 |
| `engine-pencil-puzzles.md` | The closest existing engine: its step types, technique order, and why we do not adopt it | 8 |
| `hints-and-wording.md` | Hint data, the dependency walk, and sentence templates per technique | 8 |
| `puzzle-bank-and-levels.md` | The public bank counted by rating, what each rating means, the selection procedure | 5 |

## How to read a part

- **Kind: copy** or **adapt** means the source is MIT, BSD or public domain. Code
  taken from it keeps the source's licence notice at the top of our file and gets a
  line in `THIRD-PARTY.md` (design D29).
- **Kind: idea-only** means the source is GPL, AGPL, LGPL or has no licence. There
  is no excerpt and none may be added. Use the idea, write our own code.
- **Verified:** is the checker's line. "confirmed" means the path, the excerpt and
  the licence matched the source. "WRONG" is followed by the correction; in all
  eight cases it was a line number or a side claim, never the quoted code.
- **Shaped for us** blocks are proposals by the extracting agent. They were not
  compiled or run.

## Where design.md overrides these files

| File | It says | design.md says |
| --- | --- | --- |
| `rust-ts-boundary.md` | `tsify-next` types duplicated in the binding crate, `serde-wasm-bindgen`, typed objects across the boundary | JSON strings across the boundary; types from `ts-rs` (§3). `tsify-next` has had no release since April 2025 |
| `rust-ts-boundary.md` | Exports `apply` and `hint` | Exports `apply` and `load`. A hint is a command and its result is part of the state (§5) |
| `rust-ts-boundary.md` | `console_error_panic_hook` | No panic hook; the shell catches the exception (§3, §7) |
| `rust-ts-boundary.md` | `unsafe_code` in each crate's lint table | `#![forbid(unsafe_code)]` at the top of three crates, checked by the gate (§7) |
| `engine-pencil-puzzles.md` | A `PeerElimination` technique, a `Budget` counter | Neither. Placing a digit clears its peers directly (§4) |
| `engine-pencil-puzzles.md` | Roles `Member, Pivot, Pincer, Base, Cover`; one `houses` list; triples to XY-Wing already in the enum | Roles `Target, Member, Hinge, Pincer`; `base` and `cover` house lists; six techniques until Stage 4 (§4) |
| `hints-and-wording.md` | Technique names `LockedPointing`, `LockedClaiming`; roles `Single, PairCell, TripleCell, …` | `Pointing`, `Claiming`; the roles above. Map the wording table's role names accordingly |
| `hints-and-wording.md` | `Hint { placement, chain }`; the engine reports a wrong board; a `request_hint` export | A chain whose last step places; `game` decides "the board is wrong"; `RequestHint` is a command (§4, §5) |
| `hints-and-wording.md` | Three-tap reveal as the design | Her option (D41). The default shows cell, digit and reasoning together |
| `puzzle-bank-and-levels.md` | Levels as lists of published ratings: Master 2.6, 2.8, 3.4; Extreme 3.0; level 7 with 4.0; level 8 with 4.4 | Levels by our own grade and skill-step count; ratings 4.0 and 4.4 unused (§4). See `calibration.md` for the test that decided it |
| `puzzle-bank-and-levels.md` | Bank lines carry a technique code | `<id> <givens> <solution>` only (§4) |
| `input-model.md` | `Digit { kind: Follow, Answer, Note, Opposite }`, an armed digit in the reducer, `PaintNotes` | `Enter { digit, kind: answer or note }`; arming is shell state; `PaintNotes` arrives only if she picks D32 (§5) |
| `input-model.md` | Any answer cleans up peer notes | A wrong digit with mistakes on does not (§5) |
| `ios-touch.md` | `LONG_PRESS_MS = 350` (`input-model.md` says 420) | 420 to start, tuned on her phone between 350 and 450 (§6) |
| `offline-updates-saving.md` | `save_game` and `load_game` exports; an envelope `{ schemaVersion, data }`; records and settings fixtures in the `game` crate | The state JSON is the save and carries `v`; `load` is the one export; records and settings belong to the shell (§3, §8) |
| `offline-updates-saving.md` | An extra Workbox plugin to fetch past the cache | Not needed. Workbox already fetches unhashed files with `cache: 'reload'`; checked in `PrecacheController.ts` on 28 Dec 2026 |

## Known gaps in the assessment

- Nothing was built or run, on a desktop or a phone.
- `ts-rs` was not assessed by the agents. It was chosen afterwards and its current
  version read from the registry only.
- `vite-plugin-pwa` option names were checked in its repository's types, not
  against the 2.0.0 release specifically.
- The agents could not open `reference/` or see `calibration.md`'s grids, so their
  remarks about her puzzles are second-hand. `calibration.md` holds the measurements.
