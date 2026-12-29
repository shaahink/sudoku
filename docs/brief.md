# Brief

Last updated 29 Dec 2026. Sources: her written description, her answers to six
questions the same day, three screenshots and two screen recordings, and her notes
after the first release.

## Goal

The Sudoku she already plays, minus everything around it, and smoother where it
can be. No ads. Tailored to what she asked for.

## What she asked for

| Area | Her version |
| --- | --- |
| Levels | Four: Master, Extreme, and two harder ones beyond Extreme |
| Answers | Blue |
| Notes | Grey, small, on/off toggle |
| Notes clean-up | Placing a digit clears that digit from notes in the same row, column and box |
| Mistakes on | A wrong digit shows in red; game over after 3 |
| Mistakes off | Unlimited attempts, in one of two ways she picks: |
| · repeats in red | A digit already in its row, column or box shows red. Nothing is counted |
| · nothing shown | Nothing is checked; every answer is blue |
| Full but wrong grid (mistakes off) | No message. The digits stay as placed |
| Hints | On/off; three per game; a hint explains the next logical step |
| Highlights | No guide highlights: no matching-digit tint |
| Keypad | 1–9 in a single row |
| Controls | Erase, restart |
| Timer | Yes |
| Dark mode | Black background, green grid, pale green for houses |
| Light mode | Yes |
| Ads, events, challenges | None |

## Assumptions, to confirm with her

1. **Row, column and box tint stays.** "Pale green for houses" is read as the tint
   on the selected cell's row, column and box. Only the matching-digit tint goes.
2. **Bold matching notes go too.** In the reference app, selecting a 7 makes every
   pencilled 7 bold. That is a guide highlight, so it is out.
3. **Undo stays.** It is on her current screen and she uses it; it was not in her list.
4. **Pause stays**, and the timer stops when she leaves the app.
5. **Score is gone.** The current score, monthly trophy and all-time best were not
   in her list.
6. **A hint may mark the cells it is talking about**, briefly, as the one exception
   to "no highlights".

## Open questions for her

1. **Hints on a broken board.** With mistakes off, the board may already hold a
   wrong digit when she asks for a hint, and then no logical next step exists.
   Proposed: the hint says something on the board is wrong, without saying where.
2. **Does a hint also place the digit**, or only explain and leave the move to her?
   Proposed: explain only.
3. **Names for the two new levels.**
4. **Completed lines.** The reference app throws a "Super!" overlay and a sweep
   animation when a row, column or box is finished. Proposed: nothing, or a single
   quiet flash. Her choice.
5. **Notes-mode slips.** Her one lost life in the recordings was a note typed while
   notes mode was off (see `reference-app.md`). Options to offer, and she may want
   none of them:
   - a stronger visual difference between the two modes;
   - a long press on a digit to enter the other kind without switching mode;
   - digit-first entry: pick a digit once, then tap each cell that takes it;
   - two digit rows, one for answers and one for notes, so there is no mode at all
     (this goes against her "single row").
6. **What a hint shows.** Proposed: the next digit that can be placed, where, and
   the reasoning that gets there, all at once. Alternatives: name the technique and
   the area and leave the digit to her; or reveal in three taps (where to look,
   then the reasoning, then the digit) so she can stop as soon as she sees it.
7. **After three mistakes:** the same puzzle again, a new one, or a choice?
8. **Does a digit register when her finger lands or when it lifts?** Lifting lets
   her slide off a wrong key. She tries both in the first test page and picks.
9. **Were the force-quits in the recording to escape the ads?**
10. **Ten untouched starting grids per level**, as screenshots, so the levels are
    not tuned on one sample each. On the two measured so far, Master and Extreme
    are the same kind of puzzle (`calibration.md`).
11. **Four small rules, built as proposed until she says otherwise:**
    - With mistakes on, a correct answer cannot be changed or erased.
    - With mistakes on, a wrong (red) digit does not clear her notes.
    - Tapping the digit a cell already shows clears it.
    - A note typed into a cell that holds an answer is refused, not swapped in.
12. **Do the puzzles feel like hers?** They come from a public collection made by
    a different generator. She plays a few at each level and says.
13. **Changing a mode mid-game.** Proposed: mistakes and hints on or off take
    effect at the next new game or restart.
14. **Repeats in red, the small print** (built as proposed). A wrong digit that
    repeats nothing stays blue: colouring it would give the answer away to anyone
    who tries digits in turn. When two of her own digits repeat each other, both are
    red. The puzzle's own digits never change colour.

## Consequences already accepted

- **One engine does three jobs.** A solver that works by named human techniques
  grades each puzzle, defines the four levels, and writes the hints.
- **A level is capped by what the hints can explain.** A puzzle that needs a step
  the engine cannot put into words does not ship.
- **The two new levels are ours to define.** See `calibration.md` for where her
  current puzzles sit and what a sensible step up looks like.

## Decided since, and still open

Decided (see `design.md`): a web app on her Home Screen, a Rust core under a
TypeScript shell, puzzles shipped as a graded bank. Still open: the name.
