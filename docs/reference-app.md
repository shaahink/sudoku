# The app she plays now

Sudoku.com by Easybrain, on iPhone. Observed from three screenshots and two screen
recordings made 28 Dec 2026: 6 min 13 s of an Extreme game from its first second
(`v1`), and 1 min 15 s covering a return to that game and the start of a Master
game (`v2`). Times below are video times unless marked "game clock".

This file describes behaviour so we know what "the same experience" means and what
to leave behind. It is not a design to copy.

## Screens and flows

**Launch.** Publisher splash, a loading logo, then the main screen: a carousel of
event and tournament cards, an all-time best score, `Continue Game` (showing the
clock and level of the game in progress) and `New Game`. Three tabs: Main, Daily
Challenges, Me. Reaching a game in progress takes a launch, two loading screens and
one tap.

**New game.** `New Game` opens a sheet listing Easy, Medium, Hard, Expert, Master,
Extreme. When a game is in progress the same sheet gains a seventh row, `Restart`.

**Game screen, top to bottom.**
- Back arrow, current score, settings gear.
- Four stats: monthly best score, difficulty, mistakes `0/3`, clock with a pause button.
- The grid.
- Four tools: Undo, Erase, Notes (badge reads ON or OFF), Hint (badge shows hints left; hers showed 1).
- Digits 1–9 in one row.
- A banner ad.

**Entering a digit.** Tap a cell, then tap a digit. The tapped digit pops up
enlarged, like the iOS keyboard. A correct answer floats a `+25` or `+50` label over
the cell and the score climbs.

**Notes.** With notes on, the keypad turns from blue to grey and a tapped digit
toggles a small grey note in the cell. Each digit has a fixed position in a 3×3
layout inside the cell. Placing an answer removes that digit from notes in the same
row, column and box (v1 0:36 → 0:40).

**Highlights.** The selected cell is bright blue; its row, column and box are tinted.
If the selected cell holds a digit, every other cell with that digit is tinted and
every matching note turns bold.

**Mistakes.** A wrong answer appears in red and the counter moves to `1/3`
(v1 4:43). She removed it within a second.

**Finishing a line.** Completing a row, column or box plays a sweep along it, a large
`Super!` overlay with an emoji over the middle of the grid, and a score bonus
(v1 2:05, 4:09).

**Leaving and returning.** The clock stops when the app loses focus and resumes on
`Continue Game`. Notes, answers and the mistake count all survive a force-quit.

## What gets in her way

Ordered by how much of the recording each one cost.

1. **Full-screen ads on a timer.** An interruption arrived at game clock 02:08,
   04:03 and 06:14, about every two minutes, each time on a completed line. At the
   first two she left the app, swiped it out of the app switcher and relaunched it,
   which took about 11 seconds each time (v1 2:05–2:12, 4:09–4:20). `v2` opens with
   the third: a full-screen video ad for another game by the same publisher. *The
   two-minute cadence and the reason for the force-quits are inferred from timing;
   worth confirming with her.*
2. **A banner ad under the keypad for the whole game**, changing every few seconds.
   It sits directly below the digits, where a slipped thumb lands.
3. **A note entered as an answer.** At v1 4:43 she typed 1 into a cell while notes
   mode was off. It was wrong (the cell is a 6), cost one of three lives, and she
   immediately switched notes on and pencilled the same 1 in the same cell. Her only
   mistake in six minutes was a mode slip, not a logic error.
4. **Mode switching.** She toggled Notes roughly 14 times in six minutes. Her method
   is to pencil in one digit across several cells, switch to answers to place what
   that reveals, and switch back.
5. **Celebrations that cover the grid.** `Super!` sits over the centre of the board
   and the clock shows paused while it plays.
6. **Restart is hidden.** It lives at the bottom of the `New Game` sheet on the main
   screen: back arrow, New Game, Restart.
7. **A lobby between her and the puzzle.** Events, a tournament card, a challenges
   tab with a notification badge and a profile tab stand in front of the only two
   buttons she used.
8. **A score she did not mention.** Three different scores are on screen across the
   game and main screens.

## How she plays

- Starts by pencilling one digit at a time into every cell of a box or line that
  could hold it, beginning with 1.
- Works in columns and boxes more than rows in the opening minutes.
- Places answers in short bursts when the notes resolve, then returns to notes.
- Six minutes into an Extreme puzzle she had placed 11 of 53 digits with one mistake
  and no hint.

## Not seen in the recordings

The settings screen, a hint being used, the pause screen, game over after three
mistakes, a completed puzzle, dark mode. None is needed to build her brief. The
settings screen would show which helpers she already has switched off.
