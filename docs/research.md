# Research

Gathered 28 Dec 2026. Findings to inform decisions that have not been made yet.

## The reference app

- Sudoku.com is published by Easybrain. Its store listing names hints, auto-check,
  duplicate highlighting and notes that update when a cell is filled.
- Its help centre confirms two settings: a Mistakes Limit that can be switched off,
  and Auto-Check for Mistakes, which marks wrong digits during play.
- Easybrain does not publish what its levels mean: no clue counts, no technique lists.
- The free version is ad-supported; an ad-free upgrade is listed at USD 9.99.

## Difficulty grading

- Published puzzles are graded by software that solves them step by step and
  records which techniques were needed. The rating is usually the hardest one.
- Sudoku Explainer rates on a scale from 1.0 to 11.9. HoDoKu supports over 90
  techniques, each with a level and a score.
- Research comparing difficulty metrics against timed human solves exists
  (Pelánek, Masaryk University: 1,700+ puzzles, hundreds of solvers). Technique-based
  grading is a model of difficulty, not a measurement of it.

## Getting puzzles

- The standard generator loop: make a random valid grid, remove givens, grade it,
  throw it away if it falls outside the wanted level. HoDoKu documents this.
- Open collections of rated puzzles exist (the tdoku benchmark sets, several on
  Hugging Face and Zenodo). **Licences were not checked.** One is marked for
  academic use only.
- Andrew Stuart's "Sudoku Creation and Grading" is the most direct practical guide found.

## Onto an iPhone without the App Store

| Route | Cost | Lasts | Catch |
| --- | --- | --- | --- |
| Web app added to the Home Screen | Free | No expiry | iOS may clear stored data in some conditions; sources disagree on how well an installed web app is protected |
| Native app, free Apple ID | Free | 7 days per install | Must be rebuilt and reinstalled weekly |
| Native app, Apple Developer Program | USD 99 a year | TestFlight builds 90 days; ad hoc installs longer | Needs a Mac or a cloud build service |

Since iOS 17 a Home Screen web app has the same storage origin and quota as the
site in Safari, and storage in persistent mode can be excluded from eviction
(WebKit). An in-progress game must survive either way, so save state deserves care.

## Sources

- https://apps.apple.com/gb/app/sudoku-com-number-puzzle/id1193508329
- https://sudokuios.easybrain.com/hc/en-us/articles/360000881232-How-do-I-know-that-the-sudoku-is-solved-correctly-and-complete-
- https://sudoku.com/extreme
- https://sudokupulse.pages.dev/articles/sudoku-difficulty
- https://hodoku.sourceforge.net/en/docs_cre.php
- https://www.SudokuWiki.org/Sudoku_Creation_and_Grading.pdf
- https://arxiv.org/pdf/1403.7373
- https://github.com/t-dillon/tdoku
- https://webkit.org/?p=14403
- https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide
- https://developer.apple.com/help/app-store-connect/test-a-beta-version/overview-of-testflight/
- https://apple.co/303Kt8j
