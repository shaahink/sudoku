# Touch on iPhone Safari

Assessed 28 Dec 2026 by reading source through the GitHub API. Nothing was cloned or run.

> Raw material, not the contract. The "Recommended shape" below was written by an agent that saw only this area. Where it differs from `design.md`, `design.md` wins; `README.md` in this folder lists the differences.

## What we need from this area

- Every press paints in the same frame as `pointerdown`, and selecting a cell acts at `pointerdown` (design.md §6 rules 1–2, D23, D24).
- Nothing on the page is zoomed, selected, called out, highlighted, rubber-banded or scrolled: no double-tap zoom, no pinch, no text magnifier, no long-press menu, no tap highlight, no page scroll (§6 rule 5, D22).
- Digits 1–9 sit in one row. Whether a digit commits at finger-down or at lift is the spike's decision (D23). At lift, sliding off a key cancels. A long press enters the other kind, if she wants it (D31, OPEN).
- One listener per surface, with the cell or key worked out from the touch position, so there are no dead gaps (D24, §6 rule 4).
- A portrait layout sized from the safe area, clear of the home-indicator swipe zone, with no page scroll (D22, §6 table).
- Digits and 3×3 notes that stay legible in a 41 pt cell, with tabular digits and no layout shift when a number changes (§6 rule 9).

## Sources

| Repo | Licence | Commit read | What we may do |
| --- | --- | --- | --- |
| medmunds/puzzles-web | MIT (GitHub licence endpoint; LICENSE text not opened) | 24624baecd521fa03b41ac5505cdea622372a4ae | Copy or adapt. Keep the MIT notice in any file that carries copied text |
| choganhq/chogan | MIT (GitHub licence endpoint; LICENSE text not opened) | e00fdc4507eb11cf9e070bb4d758a67067ff8ebe | Copy or adapt. Keep the MIT notice in any file that carries copied text |
| TN1ck/super-sudoku | MIT (GitHub licence endpoint; LICENSE text not opened) | cc0534fcadfc5260c2dc7b3147f8732e94622ce5 | Copy or adapt. Keep the MIT notice in any file that carries copied text |
| MathiasLengler/sudoku | MIT (GitHub licence endpoint; LICENSE text not opened) | 468b6e872c5d4eb7a4734d4e50d746c3bb35cfe0 | Copy or adapt. Keep the MIT notice in any file that carries copied text |

## Parts

### P1 - Page-level CSS baseline (no zoom, selection, highlight, rubber band or scroll)
- **Source:** choganhq/chogan, www/lib/chogan.css (lines 363 and 365–385), MIT
- **Kind:** copy
- **What it does:** `* { -webkit-tap-highlight-color: transparent }` removes the blue tap flash on every element. `overscroll-behavior-y: none` on html and body stops the rubber-band bounce at the page edge. `-webkit-text-size-adjust: 100%` stops iOS resizing text on rotation. `body.ch-noscroll` is the locked-page state: `overflow: hidden`, `position: fixed` on all four sides, `touch-action: none`, and `user-select` off. Nothing in this block stops the magnifier, which is P2 and P3.
- **Excerpt:**
```css
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--c-bg);
  color: var(--c-text);
  font-family: var(--f);
  font-size: var(--fs-md);
  line-height: 1.7;
  -webkit-text-size-adjust: 100%;
  overscroll-behavior-y: none;
}

body.ch-noscroll {
  overflow: hidden;
  position: fixed;
  top: 0; right: 0; bottom: 0; left: 0;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
```
- **Shaped for us:** Put this in `shell/src/touch/touch-layer.css` with our own variable names. Keep `box-sizing`, `-webkit-tap-highlight-color`, `overscroll-behavior` and the `position: fixed` lock. Drop `min-height: 100%` and the typography lines, because our page is a fixed 100dvh layout (D22).- **Risks:** `position: fixed` on body with `overflow: hidden` is a common iOS hack. Our rule is the same, but the spike must confirm that the page does not jump when the Home Screen app is resumed. Not verified on device.

- **Verified:** confirmed - excerpt matches `www/lib/chogan.css` lines 363 and 365-385 verbatim, including the `body.ch-noscroll` block at 378-385.

### P2 - Element-level suppression: callout, selection and touch-action on the board and keys
- **Source:** medmunds/puzzles-web, src/puzzle/puzzle-view-interactive.ts (static `styles`, `[part="puzzle"]` block, near line 518) and src/puzzle/puzzle-keys.ts (`wa-button` rule, near line 153); choganhq/chogan, www/lib/chogan.css (`.ch-game`, line 706), MIT
- **Kind:** copy
- **What it does:** `touch-action: pinch-zoom` on the play area means the browser does not pan or double-tap-zoom it, and still allows pinch. `user-select: none` and `cursor: default` stop text selection on the puzzle and the status bar. The status bar is included because iOS looks for something nearby to select when the puzzle is long-pressed. chogan's `.ch-game` rule adds `-webkit-touch-callout: none`, which stops the callout menu on a long press over images or links; the board has none, so it is belt and braces.
- **Excerpt:**
```css
      [part="puzzle"],
      [part="statusbar"] {
        /* Disable double-tap to zoom (puzzles want rapid taps)
         * and single-finger panning (puzzles want dragging).
         * Allow zooming and multi-finger panning for accessibility.
         * (Insufficient on iOS Safari; see @click and @touchstart handlers.)
         */
        touch-action: pinch-zoom;

        /* Disable long-press selection/magnifier bubble on iOS Safari.
         * If Safari gets a long-press on something that's not selectable
         * (like the puzzle), it looks for something--anything--nearby
         * to select instead (like the statusbar). A bubble on the statusbar
         * when you long-press the puzzle is annoying, so disable on both.
         */
        -webkit-user-select: none;
        -moz-user-select: none;
        user-select: none;
        cursor: default;
      }
```
```css
.ch-game { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
```
- **Shaped for us:** The comment in P2 says `touch-action: pinch-zoom` is insufficient on iOS for the double tap. We keep the rule for the surface, but it does not do the job alone. Our version is `touch-action: none` on `.surface` (the board and the digit row, as chogan's maze game does), since design rule 5 forbids pinch too. It goes in `shell/src/touch/touch-layer.css` on the class `.surface`, with `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: default;`. The double-tap guard is P3 in code, not CSS.
- **Risks:** `touch-action: none` also blocks pinch, which the design wants. Her accessibility needs are not known; the design says "no pinch", which this respects. Puzzles-web keeps pinch on purpose and we do not.

- **Verified:** confirmed - puzzles-web `puzzle-view-interactive.ts` line 518 (`touch-action: pinch-zoom`) and 526-528 (`user-select`) match; `puzzle-keys.ts` `wa-button` rule at 153; chogan.css `.ch-game` at 706 with `-webkit-touch-callout: none`.

### P3 - iOS magnifier guard in code: click and second-touchstart preventDefault
- **Source:** medmunds/puzzles-web, src/puzzle/puzzle-view-interactive.ts (`renderPuzzle` listeners at lines 113–114; comment and `handleClick`/`handleTouchStart` at lines 468–497), src/utils/events.ts (`preventDoubleTapZoomOnButtons`, and `isAppleDevice` near line 32), and src/puzzle-screen.ts (document-level click guard, line 90), MIT
- **Kind:** copy
- **What it does:** iOS Safari opens a magnifier on long press and on double-tap-and-hold. CSS does not stop it (the comment says Apple does not respect `touch-action` or `user-select` here). The project calls `preventDefault()` on every `click` on the puzzle (which blocks the bubble on long press) and on the second `touchstart` within 750 ms (which blocks it on double-tap-hold). Both are installed only on Apple devices. A separate document-level click guard stops double-tap zoom on buttons, using `composedPath()`.
- **Excerpt:**
```ts
  // Disable iOS Safari magnifier bubble popup: it gets mistakenly triggered
  // by several gestures that occur in ordinary gameplay. (And Apple does not
  // respect CSS touch-action or user-select for controlling this behavior.)
  //
  // We want to disable the popup but still allow pinch-zoom. That requires
  // preventDefault on two events:
  //   - click (disables bubble on long-press)
  //   - the _second_ touchstart in a double tap (disables bubble on double-tap-hold)
  // https://discourse.threejs.org/t/iphone-how-to-remove-text-selection-magnifier/47812/11
  //
  // (Using preventDefault unconditionally in touchstart alone--without click--would
  // be sufficient to block the bubble, but would also block pinch-zoom.)
  //
  // Because other browsers handle CSS touch-action properly, these handlers
  // are only installed on Apple devices.
  private handleClick(event: MouseEvent) {
    event.preventDefault();
  }

  private lastTouchStart = 0; // timestamp milliseconds
  private doubleTapTime = 750; // milliseconds

  @eventOptions({ passive: false })
  private handleTouchStart(event: MouseEvent) {
    const now = Date.now();
    if (now - this.lastTouchStart < this.doubleTapTime) {
      event.preventDefault();
    }
    this.lastTouchStart = now;
  }
```
```ts
export function preventDoubleTapZoomOnButtons(event: MouseEvent) {
  if (event.composedPath().some(shouldPreventDoubleTapZoom)) {
    event.preventDefault();
  }
}
```
- **Shaped for us:** Put it in `shell/src/touch/touch-layer.ts` as `guardMagnifier(root: HTMLElement): () => void`, attached to the board and the digit row only. Our variant is simpler than puzzles-web's, because design rule 5 forbids pinch, so the unconditional `touchstart` `preventDefault` (the version the comment calls sufficient) is available. Attach `touchstart` with `{ passive: false }` and call `preventDefault()` on every touch on the surface. Attach `click` and call `preventDefault()` too. puzzles-web installs these only on Apple devices (`isAppleDevice`, `src/utils/events.ts`). We can do the same, or install them everywhere if the spike shows no harm on other platforms (not verified).
- **Risks:** The comment says the unconditional `touchstart` guard blocks pinch, which we want. Whether `preventDefault()` on `touchstart` also stops the `pointerdown` from firing is not confirmed by these sources. P5 says `pointerdown` cannot stop the click on iOS, which is the reverse problem. The spike must confirm both before the guard is trusted. Not verified on device.

- **Verified:** confirmed - the listeners at lines 113-114 and the comment and handlers at 468-497 match; `events.ts` `isAppleDevice` at line 32 and `preventDoubleTapZoomOnButtons` at 77; `puzzle-screen.ts` line 90 is the document-level click guard; the Apple-only install (`when(isAppleDevice, ...)`) is as stated.

### P4 - One pointer listener per surface, with capture and implicit-capture handling
- **Source:** medmunds/puzzles-web, src/puzzle/puzzle-view-interactive.ts (`handlePointerDown` capture block near lines 368–378; the comment "pointerCapture is automatically released on pointerup" at line 413; the `pointerTracking` cancel path near line 424); MathiasLengler/sudoku, sudoku-web/src/app/grid/cell.tsx (`onPointerDown` at line 108, releasing implicit capture at lines 118–121, `onPointerEnter` at line 127), MIT
- **Kind:** adapt
- **What it does:** puzzles-web puts one `pointerdown`, `pointermove`, `pointerup` and `pointercancel` set on the wrapper `div` around the canvas. It maps the touch to a puzzle location with `getBoundingClientRect` (`getPuzzleLocation`), and after `processMouse` says the press is consumed it calls `setPointerCapture(pointerId)` so drags keep arriving. Mathias's grid handles each cell separately, and on touch it calls `releasePointerCapture` on the target at `pointerdown`, with the comment "Disable implicit pointer capture, e.g. handle touch events with mouse event semantics". Its cells select on `pointerenter` as well as `pointerdown`.
- **Excerpt:**
```tsx
            onPointerDown={({ buttons, isPrimary, pointerId, pointerType, target }) => {
                if (
                    // Left Mouse, Touch Contact, Pen contact
                    buttons !== 1 ||
                    !isPrimary
                ) {
                    return;
                }
                console.debug("onPointerDown", { isPrimary, buttons, pointerId, pointerType, target });

                // Disable implicit pointer capture, e.g. handle touch events with mouse event semantics
                if ((target as Element).hasPointerCapture(pointerId)) {
                    (target as Element).releasePointerCapture(pointerId);
                }

                if (pointerType !== "touch") {
                    handlePosition(gridPosition).catch(console.error);
                }
            }}
```
```ts
    const consumed = await this.puzzle.processMouse(location, press);
    if (consumed) {
      this.pointerTracking = { drag, release, pointerId };
      try {
        this.canvas.setPointerCapture(pointerId);
      } catch (_error) {
        // The pointer is already up (pointerId is no longer active).
        // Probably a tap that's completed -- pointer capture isn't needed.
      }
```
- **Shaped for us:** Use one `pointerdown` listener on each surface (the board, the digit row, the tools row). Ignore `!event.isPrimary`, so a second finger does nothing (design rule 6). Find the target index from the event's `clientX`/`clientY` and the surface's `getBoundingClientRect()` (see the function in Recommended shape). Act on press for the board (rule 2). For the digit row, the lift variant needs the `pointerup` coordinates, not its target, because touch implicit capture keeps the target as the element pressed (Mathias's comment). Call `setPointerCapture` only if D32 drag-to-paint is built. Otherwise do not capture.
- **Risks:** `setPointerCapture` throws if the pointer is already up (puzzles-web wraps it in try/catch). Mathias's `pointerenter` selection fires for any primary contact, which would select while a finger slides across the board. Our board acts on press only, so we do not copy `pointerenter`. Mathias's reading of touch capture is a comment, not a test; not verified on device.

- **Verified:** confirmed - the touch capture block is at 368-380, the 'automatically released on pointerup' comment at 413 and the cancel path at 418-424; Mathias `cell.tsx` `onPointerDown` at 108, the implicit-capture release at 118-121 and `onPointerEnter` at 127 match the excerpt and the stated lines.

### P5 - Digit-row press on touchstart with preventDefault, so the click never arrives
- **Source:** medmunds/puzzles-web, src/puzzle/puzzle-keys.ts (`handleButtonPress` and the `@click`/`@touchstart` listeners on the `part="base"` div, near lines 77–78 and 101–120), MIT
- **Kind:** adapt
- **What it does:** Keys are one `div` with two delegated listeners, `click` and `touchstart` (`passive: false`). A press is found with `event.target.closest("[data-button]")`. `preventDefault()` on `touchstart` suppresses the later `click`. The comment says this is needed because iOS Safari cannot stop the click from a `pointerdown`. The result is a finger-down action with no double fire.
- **Excerpt:**
```ts
  @eventOptions({ passive: false })
  private async handleButtonPress(event: PointerEvent | TouchEvent) {
    // Delegated listener for both touchstart and click events.
    // (On touch devices, preventDefault on touchstart will avoid a later click event.
    // This must be installed on touchstart rather than pointerdown, because it's
    // impossible on iOS Safari to prevent a pointerdown from generating a click.)
    if (!(event.target instanceof HTMLElement)) {
      return;
    }
    const target = event.target.closest("[data-button]");
    const dataButton = target?.getAttribute("data-button") ?? null;
    if (dataButton !== null) {
      event.preventDefault();
      const button = Number.parseInt(dataButton, 10);
      if (!Number.isNaN(button)) {
        await this.puzzle?.processKey(button);
      } else if (!import.meta.env.PROD) {
        throw new Error(`Invalid data-button="${dataButton}"`);
      }
    }
  }
```
- **Shaped for us:** The finger-down variant of the digit row (`touchstart`, `passive: false`, `preventDefault()`) is what this part gives us. The lift variant uses `pointerup`, per P4, and cancels on slide-off by comparing the lift index with the press index. Both variants need the digit row's coordinate map (`keyIndexAt`), not `closest()`. We keep `closest()` only for the tools row, which has real buttons. The spike keeps both behind the switch the design calls for (§9).
- **Risks:** A `touchstart` listener that always calls `preventDefault()` stops scrolling too. The surface is `touch-action: none` anyway, so this costs nothing. Sliding off a key does not cancel in this code; that cancel behaviour is ours to build (design rule 3). Not verified on device.

- **Verified:** confirmed - `puzzle-keys.ts` renders one div with part 'base' carrying `@click` and `@touchstart` (75-79); `handleButtonPress` at 102-120 and the iOS comment at 103-106 are verbatim.

### P6 - 44 px hit areas as a pseudo-element, with a static test
- **Source:** choganhq/chogan, www/lib/chogan.css (lines 772–773, 1069–1070, 1273), and tools/tests/touch-target.js (test helper `hit`, first 16 lines of the test body), MIT
- **Kind:** copy
- **What it does:** The visible control stays its own size. An `::after` pseudo-element, absolutely positioned and 44 px tall (or 44×44 for round buttons), extends the tap area in the same element. The test reads the CSS text with a regex and checks for the `::after` rule, `position: absolute`, `height: 44px` and `margin-top: -22px`. It proves the rule exists in the file; it does not measure a tap.
- **Excerpt:**
```css
button.ch-badge::after,
.ch-seg button::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 44px; margin-top: -22px; }
.ch-iconbtn::after, .ch-search__clear::after { content: ''; position: absolute; top: 50%; left: 50%; width: 44px; height: 44px; margin: -22px 0 0 -22px; }
.ch-btn--sm::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 44px; margin-top: -22px; }
.ch-switch::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 44px; margin-top: -22px; }
```
```js
    const hit = (src, sel, pseudo = '::after') => {
      const rules = src.match(/[^{}]+\{[^{}]*\}/g) || [];
      return rules.some((r) => {
        const [names, body] = r.split('{');
        return names.split(',').some((n) => n.trim() === sel + pseudo) &&
          /content:/.test(body) && /position: absolute/.test(body) && /height: 44px/.test(body) &&
          /top: 50%/.test(body) && /margin-top: -22px/.test(body);
      });
    };
```
- **Shaped for us:** This pattern only works with one listener per element, because overlapping pseudo-elements take the taps of their neighbours. Our build uses one listener per surface and maps the touch position to an index, so a 41 pt cell is its own hit area and there is nothing to extend. The pseudo-element is for the four-button tools row only, if it is built as separate buttons, and it goes in `shell/src/touch/touch-layer.css`: `.tool::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 44px; margin-top: -22px; }` (our own class name, same rule). chogan's test is a regex on CSS text. If we copy the idea, our gate needs a device or browser check to mean anything (design §7, ladder step 7).
- **Risks:** The `::after` overlaps the neighbouring tool's area if the tools are closer than 44 px. chogan's own comment says a wider `::after` would take the neighbour's taps, so the tools row needs a gap of at least the overlap. Not verified on device.

- **Verified:** confirmed - chogan.css 772-773, 1069-1070 and 1273 match; the `hit` helper is in `tools/tests/touch-target.js` at 10-18. The point that a wider ::after would take the neighbour's taps, cited in Risks, is in chogan.css 1352 and touch-target.js 52.

### P7 - Long-press detection with a hold time and a drag radius
- **Source:** medmunds/puzzles-web, src/utils/touch.ts (`detectSecondaryButton` and its option defaults), MIT. Compare choganhq/chogan, www/games/sudoku/index.html (`LONG_MS = 420`, pad `pointerdown`/`pointerup`/`pointercancel`/`pointerleave` at lines 1124–1138 and 704)
- **Kind:** adapt
- **What it does:** A touch becomes a "secondary" press if it is held for `holdTime` (350 ms) without moving more than `dragThreshold` (8 px) from the start point. A second finger within the hold time also counts (two-finger tap). The function listens on the target and, in capture phase, on the window, and cancels on move, on up or on a third finger. It returns the unhandled event so the press is not lost.
- **Excerpt:**
```ts
export interface DetectSecondaryButtonOptions {
  /**
   * Whether to detect long-press as the secondary button.
   */
  longPress?: boolean;

  /**
   * How long (in msec) to wait before deciding whether it's the secondary
   * button. This is both the minimum length of a long-press and the maximum
   * time between first and second fingers in a two-finger-tap.
   */
  holdTime?: number;

  /**
   * If the finger moves further than this before holdTime, it's _not_ the
   * secondary button. (CSS pixels, radius around the initial pointerdown.)
   */
  dragThreshold?: number;
}
```
```ts
export async function detectSecondaryButton(
  event: PointerEvent,
  {
    longPress = true,
    twoFingerTap = true,
    holdTime = 350,
    dragThreshold = 8,
  }: DetectSecondaryButtonOptions,
): Promise<DetectSecondaryButtonResult> {
```
- **Shaped for us:** Design D31 (long press enters the other kind) is OPEN, so this is for the spike only. Build a much smaller version in `shell/src/touch/long-press.ts`: start a timer on `pointerdown`, cancel it on `pointermove` past 8 px, on `pointerup`, and on `pointercancel`, and fire the long-press callback at 350 ms. Skip the two-finger tap; design rule 6 says a second finger never cancels the first. Put the hold time in a config constant `LONG_PRESS_MS = 350` and tune on her phone.
- **Risks:** The puzzles-web function is async and can delay the first press by up to twice `holdTime`, so it cannot give the finger-down paint the design needs (rule 1). A long-press timer must start after the press has already painted, not before. chogan uses 420 ms; the value is a guess for us until the spike measures it.

- **Verified:** confirmed - `touch.ts` defaults `holdTime = 350` and `dragThreshold = 8` (54-55), the async signature, and the window capture listeners (172-175) match; chogan `LONG_MS = 420` is at line 704 and the pad handlers at 1124-1138. The sub-claim that the detector cancels on a third finger was not confirmed.

### P8 - Cell digits and 3×3 notes sized with container query units
- **Source:** choganhq/chogan, www/games/sudoku/index.html (`.sd-board` line 84, `aspect-ratio: 1; container-type: inline-size` line 93, `.sd-cell` digit size line 118, `border-radius` line 122, `.sd-notes` and `.sd-notes span` lines 139–140, `.sd-sum` line 222); MathiasLengler/sudoku, sudoku-web/src/app/theme/styles.css (`.cell` container line 146, `.cell-value` line 188, `.candidate` line 205), MIT
- **Kind:** adapt
- **What it does:** The board is a square, its width is its own container (`container-type: inline-size`), and every digit and note is sized in `cqi` or `cqmin` of its own cell, so a 41 pt cell and a 52 pt cell both fit. chogan keeps a floor with `max()`, so the notes never go below 7 px. Mathias sets each cell as a container (`container: cell / size`) and sizes the value at `100cqmin`, and each note at `calc(100cqmin / var(--base))`, so the 3×3 notes divide the cell evenly. chogan lays the notes out as a fixed 3×3 grid of `minmax(0, 1fr)` tracks, the same trick in CSS grid.
- **Excerpt:**
```css
  .sd-board {
    display: grid;
    /* the 1px tracks between the boxes widen the gap there, in the frame's own
       colour, while every cell keeps the same size (#411) */
    grid-template-columns: repeat(3, minmax(0, 1fr)) 1px repeat(3, minmax(0, 1fr)) 1px repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr)) 1px repeat(3, minmax(0, 1fr)) 1px repeat(3, minmax(0, 1fr));
    aspect-ratio: 1; container-type: inline-size;
    background: var(--sd-frame); gap: 2px; padding: 3px;
```
```css
  .sd-cell {
    ...
    font-size: max(15px, 6cqi); font-weight: 700; color: var(--sd-given);
```
```css
  .sd-notes { display: grid; grid-template: repeat(3, minmax(0, 1fr)) / repeat(3, minmax(0, 1fr)); width: 100%; height: 100%; padding: 2px; }
  .sd-notes span { font-size: max(7px, 2.4cqi); font-weight: 700; color: var(--sd-note); display: grid; place-items: center; line-height: 1; }
```
```css
.cell {
    contain: strict;
    container: cell / size;
```
```css
.cell-value {
    line-height: 1;
    text-align: center;
    font-size: 100cqmin;
}
```
```css
.candidate {
    --candidate-column: 0;
    --candidate-row: 0;
    ...
    font-size: calc(100cqmin / var(--base));
```
- **Shaped for us:** The board is `aspect-ratio: 1; container-type: inline-size;` and sized by the layout's flex rules to the space the band gives it (design §6 table: about 374 pt on a 390 × 844 phone). Digits are `font-size: max(15px, 6cqi)` as chogan has them, to be tuned on her phone. Notes are a fixed 3×3 grid with `max(7px, 2.4cqi)`. The digit row keys are sized from the row width, not the other way round. Use `font-variant-numeric: tabular-nums` on digits (chogan does this on `.sd-cell`) for rule 9.
- **Risks:** Container query units need Safari 16 or later, which the target (iOS 26) has. Our build does not verify the support claim here. The layout is a single portrait screen, so the mobile-only `@container` ranges from chogan are not needed. Not verified on device.

- **Verified:** WRONG - the `.sd-sum` rule is at line 220, not 222. The other cited lines are right: `.sd-board` 84, `aspect-ratio` 93, `.sd-cell` 118, `border-radius` 122, `.sd-notes` 139-140; Mathias `.sudoku-game` 75, `.grid` touch-action 130, `.cell` 146, `.cell-value` 185-188.

## Recommended shape for our build

**Files to create** (under the shell, as design.md §3 says):

- `shell/index.html`: the viewport and theme meta tags below, the inline skeleton (design §6 "First paint").
- `shell/public/manifest.webmanifest`: the manifest fields below.
- `shell/public/apple-touch-icon.png`: 180 × 180 (super-sudoku uses this size; chogan uses 192).
- `shell/src/touch/touch-layer.css`: the baseline (P1), the surface rule (P2), the 44 px rule if the tools row is separate buttons (P6), and the `cqi` sizing (P8).
- `shell/src/touch/grid-hit.ts`: pure coordinate mapping, no DOM, unit-tested in the browser or with Vitest.
- `shell/src/touch/touch-layer.ts`: `installSurface` and `guardMagnifier`.
- `shell/src/touch/long-press.ts`: the timer in P7. Stage 1 or later; not needed for the Stage 0 spike.
- `shell/src/touch/grid-hit.test.ts`: the mapping tests.

**Grid-hit functions** (TypeScript, our names):

```ts
// shell/src/touch/grid-hit.ts
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Cell index 0..80 (row-major) for a client point over the board. Clamped to the board, so no dead gaps. */
export function cellIndexAt(clientX: number, clientY: number, box: Box): number {
  const col = clamp(Math.floor(((clientX - box.left) / box.width) * 9), 0, 8);
  const row = clamp(Math.floor(((clientY - box.top) / box.height) * 9), 0, 8);
  return row * 9 + col;
}

/** Key index 0..count-1 for a client point over a single row of keys (the digit row, count 9). */
export function keyIndexAt(clientX: number, box: Box, count: number): number {
  return clamp(Math.floor(((clientX - box.left) / box.width) * count), 0, count - 1);
}

/** True if a point lies on the surface. Used at lift to detect a slide off the row. */
export function isInside(clientX: number, clientY: number, box: Box): boolean {
  return clientX >= box.left && clientX < box.left + box.width &&
    clientY >= box.top && clientY < box.top + box.height;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
```

Note: the board is 9 × 9 cells with a 1 px box divider in the design's layout, so a strict `cellIndexAt` is an approximation of the drawn cells. The gap between cells is part of the cell's tile, and the spike should measure whether the first and last cells of a row are reachable at their edges.

**Surface installer** (signatures only):

```ts
// shell/src/touch/touch-layer.ts
export interface SurfaceMap {
  indexAt(clientX: number, clientY: number, box: Box): number | null;
}

export interface SurfaceHandlers {
  onDown(index: number): void;         // finger-down; the board acts here (rule 2)
  onUp(index: number | null): void;    // lift; null when it slid off or left the surface
}

/** One pointerdown listener on the surface; pointerup on the same pointer for the lift variant. Ignores non-primary pointers. */
export function installSurface(surface: HTMLElement, map: SurfaceMap, handlers: SurfaceHandlers): () => void;

/** Blocks the iOS magnifier on the surface: preventDefault on touchstart (passive false) and on click. Returns the disposer. */
export function guardMagnifier(surface: HTMLElement): () => void;
```

**Configuration values** (in one constants module):

- `LONG_PRESS_MS = 350` and `LONG_PRESS_SLOP_PX = 8` (P7 defaults from puzzles-web; the spike may change them).
- `DOUBLE_TAP_MS = 750` only if the guard keeps the second-touch rule of P3. With the unconditional guard it is not used.
- Board width and digit-row width come from the layout, not from constants. Cell size is `board.width / 9` at runtime.

**Head and manifest** (`shell/index.html`, `shell/public/manifest.webmanifest`):

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
```

Sources for these: `viewport-fit=cover` from choganhq/chogan www/index.html line 5; `theme-color` media query from MathiasLengler/sudoku sudoku-web/index.html lines 12–13; `apple-touch-icon` from TN1ck/super-sudoku index.html line 13 (with `sizes="180x180"`); manifest link from TN1ck/super-sudoku index.html line 16. `#000000` is the dark background in design §6 Themes, not a source value. The light `theme-color` is not set: the design's light palette is undecided.

- `user-scalable=no` and `maximum-scale=1` appear in TN1ck/super-sudoku index.html lines 6–8 and MathiasLengler/sudoku sudoku-web/index.html lines 6–8. We do not put them in the viewport: design rule 5 is met by CSS and the guard, and iOS is not verified to honour `user-scalable=no` (see Not verified).
- Manifest, shaped for us: `name` and `short_name` are placeholders until D35 is decided. `"start_url": "./"`, `"scope": "./"`, `"display": "standalone"`, `"orientation": "portrait"`, `"background_color": "#000000"`, `"theme_color": "#000000"`, and `icons` at 192 and 512, plus a maskable 512. chogan's manifest (`www/manifest.webmanifest`, lines 81–92) has the same shape, with `"orientation": "any"`.
- Status bar and home indicator: none of the four sets `apple-mobile-web-app-status-bar-style` or `apple-mobile-web-app-capable`, and none has a status-bar or home-indicator handler. chogan's only safe-area handling is CSS variables in `www/lib/chogan.css` lines 177–180: `--safe-t: max(env(safe-area-inset-top, 0px), var(--ch-inset-t, 0px));` and the matching `-b`, `-l`, `-r` lines. Our layout uses `env(safe-area-inset-*)` directly (no Android fallback is needed), and keeps the bottom slack clear of the home-indicator swipe zone (design §6 table, "Slack").

**Sizing:** P8. The board is a square container, digits and notes are `cqi`-sized, and the layout's flex rules give the board the space left after the status and tools bands.

## Conflicts with design.md

1. **§6 rule 4 and the "about 41 pt" cells in the §6 table, against the 44 px rule that the sources use.** chogan's test (`tools/tests/touch-target.js`) asks for 44 px hit areas, and its comment cites NEW_GAME.md. Nine 44 pt cells need 396 pt, which is more than the 390 pt phone width before margins. The design should say that cells and keys tile the surface, not that each one is 44 pt. The 44 px rule applies to the tools row only, if that row uses separate buttons (P6).
2. **D22, safe-area layout, and the viewport.** puzzles-web's viewport (in `puzzle.html.hbs` and `index.html.hbs`) is `width=device-width, initial-scale=1.0`, with no `viewport-fit=cover`. Without `viewport-fit=cover`, `env(safe-area-inset-*)` is not expected to return the insets (general WebKit behaviour; not verified here). The design should name `viewport-fit=cover` in D22, as chogan does.
3. **D9, no workaround that depends on one iOS version.** puzzles-web's `src/utils/ios-worker-heartbeat.ts` is a timer that keeps a worker awake, added for "iOS Safari 1s intermittent worker communication delay" on "iOS 26.4.2" and later. It only matters if the engine runs in a Worker. The design does not say where the WebAssembly engine runs (D11, D13). Decision needed: keep the engine on the main thread, so the heartbeat does not apply. If the engine goes in a Worker, D9 and this heartbeat conflict and the design must say which wins.
4. **§6 rule 5 and the magnifier guard.** The design says "the known fix cancels the default action on a second touch in quick succession". puzzles-web does that (P3), and keeps pinch. Design rule 5 forbids pinch, so the simpler unconditional `touchstart` guard (its own comment says it is sufficient, and blocks pinch) fits the design better. The design should name the unconditional guard, not the timed one, and drop the 750 ms window.
5. **§6 rules 2 and 3, which act at press.** Rule 2 (cells act at `pointerdown`) agrees with puzzles-web's canvas (P4) and Mathias's non-touch path (`pointerdown`). chogan and super-sudoku act on `click`, which on iOS arrives at lift. No change is needed, but the design should record that the board's choice is the minority pattern and why.
6. **D23 and the lift variant.** The design says lift cancels on a slide off the key (rule 3). puzzles-web's key row (P5) acts on `touchstart` and has no slide-cancel, so it is the finger-down variant only. The lift variant needs the `pointerup` coordinates (P4), because touch implicit capture keeps the target as the pressed element. The design can leave D23 as it is, but the spike must build both variants on coordinates, not on targets.
7. **D22, portrait only, and the manifest.** The design says portrait only and the layout does not reflow in landscape (§6). The manifest `orientation` field may be ignored by iOS (not verified); chogan sets `"any"`. The design should not depend on the manifest to lock orientation; the centred portrait layout in §6 covers it.

No conflict with D24 (one listener per surface), D11 (TypeScript shell), D12 (ordinary elements and CSS) or the §6 `tabular digits` rule: puzzles-web (P4), chogan (P8) and Mathias (P8) all agree.

## Open questions

1. Does `preventDefault()` on `touchstart` stop `pointerdown` from firing on iOS 26? P3 and P5 imply it does not stop the click from `pointerdown`, but the spike has to check that the press still paints at finger-down with the guard in place.
2. On iOS 26, does `touch-action: none` on the surface stop double-tap zoom without the magnifier guard? puzzles-web's comment says `touch-action` is insufficient on iOS for double tap, and chogan relies on `touch-action: manipulation` for its controls. The spike should test the surface with and without the guard.
3. Does iOS 26 Safari still honour `user-scalable=no` or `maximum-scale=1`? Two sources set them, and we do not rely on them. If iOS ignores them, nothing changes; if it honours them, pinch is blocked as the design wants.
4. Is the magnifier still triggered by a long press on the board with `-webkit-user-select: none` and `-webkit-touch-callout: none` alone? puzzles-web's comment says CSS does not stop it. The spike should record this on her phone, since the design says the CSS fix is "reported" but not confirmed.
5. Is 41 pt a comfortable digit key on her phone, given that the design allows the spike to move the split? That is for her to judge.
6. Long-press time for D31: puzzles-web uses 350 ms, chogan's sudoku uses 420 ms. Which feels right on her phone?
7. Does a Home Screen web app on iOS 26 need `apple-mobile-web-app-capable` and `apple-mobile-web-app-status-bar-style` for standalone launch and a clear status bar? None of the four sets them. The spike should test with and without.
8. Does iOS honour the manifest `orientation` field for a Home Screen app? If not, the portrait layout must hold on its own (design §6).

## Not verified

- Nothing was run. No device, simulator or browser was used, so every behaviour above is what the sources say in their code and comments, not what the phone does.
- LICENSE texts were not opened. Each licence is the value from the GitHub `license` endpoint, which reads MIT.
- Repo-wide code search partly failed. The GitHub search API returned rate-limit 403 for MathiasLengler/sudoku and TN1ck/super-sudoku (searches for `touchstart`, `gesturestart`, `touch-callout`, `magnif`). Those two repos were read only at the named files, so an unlisted file may hold a touch rule I did not see. For choganhq/chogan and medmunds/puzzles-web the searches returned results and I used them.
- medmunds/puzzles-web `src/puzzle/puzzle-view-interactive.ts`: I read lines 95–135, 225–300, 365–400 and 440–540. I did not read lines 300–365 (the secondary-button wiring) or 400–440 in full.
- medmunds/puzzles-web `src/utils/touch.ts`: I quoted the option defaults and their docs, not the whole function body.
- choganhq/chogan `www/lib/chogan.css`: I read the reset block (lines 355–390), the safe-area variables (lines 170–195), the hit-area rules and the `.ch-game` rule. I did not read the rest of the 1,940 lines.
- choganhq/chogan `NEW_GAME.md` (cited by `tools/tests/touch-target.js` for the 44 px rule) was not opened.
- choganhq/chogan `tools/tests/touch-target.js`: I read the first sixteen lines of the test body and did not run it.
- MathiasLengler/sudoku `onPointerEnter` on touch: my reading is that a touch contact fires `pointerenter` and so selects. This is not tested, and I have not checked whether iOS fires `pointerenter` on a touch.
- The discourse thread in the puzzles-web comment (the magnifier fix) was not opened.
- Container query units on the target iOS: the sources use them; I did not check the support table.
- Safe-area inset values on an iPhone 17 in Home Screen mode: not measured (design §10 already lists this).
- Whether `preventDefault()` on `touchstart` suppresses `pointerdown` on iOS: not stated by any source I read; open question 1.

## Verification

- Checked: licences (all MIT via the GitHub licence endpoint) and that all four commit SHAs exist.
- Checked: every verbatim excerpt line by line and in order against the fetched source. All matched. The P2 and P6 excerpts use elisions and are faithful.
- Corrected: nothing was replaced; the only wrong item is the P8 line number for .sd-sum (see the part note).
- Checked conflicts: the puzzles-web viewport (width=device-width, initial-scale=1.0, no viewport-fit) in puzzle.html.hbs and index.html.hbs; the iOS 26.4.2 and 1-second wording in ios-worker-heartbeat.ts; chogan viewport-fit=cover at index.html line 5; the Mathias theme-color lines 12-13; the TN1ck apple-touch-icon sizes at line 13 and manifest at line 16; chogan manifest orientation 'any' at line 85; the safe-area variables at chogan.css 177-180.
- Could not check: any iOS device behaviour (touch, magnifier, pointer events, safe-area insets). The statement that iOS fires pointerenter on touch was not tested.
