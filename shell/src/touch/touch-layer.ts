/**
 * The touch layer: one set of pointer listeners per surface, with the cell or
 * key worked out from where the finger is (D24, design.md §6).
 *
 * A surface is a tiled element: the board, the digit row, the tools row. The
 * layer knows nothing about Sudoku. It reports a press, whether the finger is
 * still on the tile it pressed, and how the press ended.
 */

import { isInside, type Box } from "./grid-hit";

/** Which tile a point is on. Must clamp, so every point has a tile. */
export type IndexAt = (clientX: number, clientY: number, box: Box) => number;

export interface SurfaceHandlers {
  /** Finger down on a tile. Paint the press inside this call (rule 1). */
  onDown(index: number, event: PointerEvent): void;
  /** The finger moved. `over` is false once it has slid off the tile it pressed. */
  onMove?(index: number, over: boolean): void;
  /** Finger lifted. `committed` is false when it lifted off the tile it pressed (rule 3). */
  onUp(index: number, committed: boolean): void;
  /** The system took the touch away. Nothing is committed. */
  onCancel?(index: number): void;
}

interface Press {
  readonly pointerId: number;
  readonly index: number;
  readonly box: Box;
}

/** Installs the listeners and returns the function that removes them. */
export function installSurface(
  surface: HTMLElement,
  indexAt: IndexAt,
  handlers: SurfaceHandlers,
): () => void {
  const tracker = new PressTracker(surface, indexAt, handlers);
  const listeners = [
    ["pointerdown", tracker.down],
    ["pointermove", tracker.move],
    ["pointerup", tracker.up],
    ["pointercancel", tracker.cancel],
  ] as const;
  for (const [type, listener] of listeners) {
    surface.addEventListener(type, listener);
  }
  return () => {
    for (const [type, listener] of listeners) {
      surface.removeEventListener(type, listener);
    }
  };
}

/** Follows one finger on one surface, from the press to the lift. */
class PressTracker {
  private press: Press | null = null;

  constructor(
    private readonly surface: HTMLElement,
    private readonly indexAt: IndexAt,
    private readonly handlers: SurfaceHandlers,
  ) {}

  readonly down = (event: PointerEvent): void => {
    // A second finger never cancels the first (rule 6): it is not primary.
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    // A new primary pointer while one is held means the old lift never came.
    if (this.press !== null) {
      this.handlers.onCancel?.(this.press.index);
    }
    const box = this.surface.getBoundingClientRect();
    const index = this.indexAt(event.clientX, event.clientY, box);
    this.press = { pointerId: event.pointerId, index, box };
    capture(this.surface, event.pointerId);
    this.handlers.onDown(index, event);
  };

  readonly move = (event: PointerEvent): void => {
    if (this.press?.pointerId === event.pointerId) {
      this.handlers.onMove?.(this.press.index, this.isOver(event, this.press));
    }
  };

  readonly up = (event: PointerEvent): void => {
    const ended = this.end(event);
    if (ended !== null) {
      this.handlers.onUp(ended.index, this.isOver(event, ended));
    }
  };

  readonly cancel = (event: PointerEvent): void => {
    const ended = this.end(event);
    if (ended !== null) {
      this.handlers.onCancel?.(ended.index);
    }
  };

  /** The press this event ends, cleared, or null if it belongs to another pointer. */
  private end(event: PointerEvent): Press | null {
    if (this.press?.pointerId !== event.pointerId) {
      return null;
    }
    const ended = this.press;
    this.press = null;
    return ended;
  }

  /**
   * Whether the finger is on the tile it pressed. The position comes from the
   * event's coordinates: on a touch screen the event's target stays the
   * element first pressed, wherever the finger has gone.
   */
  private isOver(event: PointerEvent, press: Press): boolean {
    return (
      isInside(event.clientX, event.clientY, press.box) &&
      this.indexAt(event.clientX, event.clientY, press.box) === press.index
    );
  }
}

/**
 * Keeps the rest of the press coming to the surface when the pointer leaves
 * it. Touch does this by itself; a mouse does not. It throws if the pointer is
 * already up, which only means the press was a tap that has finished.
 */
function capture(surface: HTMLElement, pointerId: number): void {
  try {
    surface.setPointerCapture(pointerId);
  } catch {
    // Nothing to keep: the pointer has already lifted.
  }
}

function stop(event: Event): void {
  event.preventDefault();
}

/**
 * Blocks the iOS text magnifier, the long-press menu and double-tap zoom on a
 * surface, by cancelling the default action of every `touchstart` and of
 * `click`. CSS alone is reported not to stop the magnifier. This is the
 * unconditional form: it also blocks pinch, which rule 5 wants gone.
 *
 * Pointer events are dispatched before touch events and are not cancelled by
 * this, so `pointerdown` still arrives. The phone check confirms it.
 */
export function guardMagnifier(surface: HTMLElement): () => void {
  surface.addEventListener("touchstart", stop, { passive: false });
  surface.addEventListener("click", stop);
  surface.addEventListener("contextmenu", stop);
  return () => {
    surface.removeEventListener("touchstart", stop);
    surface.removeEventListener("click", stop);
    surface.removeEventListener("contextmenu", stop);
  };
}

/**
 * Milliseconds from a pointer event to the end of the frame that painted its
 * effect. `requestAnimationFrame` runs just before the paint; the message
 * posted from inside it is handled just after.
 */
export function timeToPaint(event: PointerEvent, report: (ms: number) => void): void {
  requestAnimationFrame(() => {
    const channel = new MessageChannel();
    channel.port1.addEventListener("message", () => {
      report(performance.now() - event.timeStamp);
      channel.port1.close();
    });
    channel.port1.start();
    channel.port2.postMessage(null);
  });
}
