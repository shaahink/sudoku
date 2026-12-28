/**
 * What is open over the game, and what each thing she asks for does. The
 * screens draw from what this hands them and send every request back here.
 */

import type { State } from "../generated/State";
import { createHintPosition } from "../hints/steps";
import type { LevelId, Records, Settings, ThemeChoice } from "../model";
import type { KeptValue } from "../persistence/kept-value";
import { recordsAfter } from "../persistence/record-events";
import {
  overlayAfter,
  type Overlay,
  type ScreenInput,
  type ScreenRequest,
} from "../screens/contract";
import { recordsText } from "../screens/words";
import type { Store } from "../store";
import type { Games } from "./games";

export interface SessionDeps {
  readonly store: Store;
  readonly settings: KeptValue<Settings>;
  readonly records: KeptValue<Records>;
  readonly games: Games;
  readonly version: string;
  /** The board and the key rows. `hintStep` is the step of a hint on show, from 0. */
  paint(state: State, hintStep: number): void;
  render(input: ScreenInput): void;
  applyTheme(choice: ThemeChoice): void;
  copy(text: string): Promise<void>;
  reload(): void;
  /** A level's puzzles could not be loaded. */
  unavailable(level: LevelId): void;
}

export interface Session {
  request(request: ScreenRequest): void;
  /** While a page is open the clock stays stopped, whatever the phone reports. */
  pageOpen(): boolean;
  show(): void;
}

type SettingRequest = Extract<ScreenRequest, { type: "setTheme" | "setMistakes" | "setHints" }>;
type GameRequest = Extract<ScreenRequest, { type: "pause" | "resume" | "dismissHint" }>;

const TO_THE_GAME: readonly ScreenRequest["type"][] = ["pause", "resume", "dismissHint"];

/** Requests that are a command of the game's, sent on as they are. */
function isForTheGame(request: ScreenRequest): request is GameRequest {
  return TO_THE_GAME.includes(request.type);
}

export function createSession(deps: SessionDeps): Session {
  return new LiveSession(deps);
}

class LiveSession implements Session {
  private overlay: Overlay | null = null;
  private before: State;
  private readonly hintPosition = createHintPosition();

  constructor(private readonly deps: SessionDeps) {
    this.before = deps.store.state();
    // Records first, so the screen that follows a win shows the new best time.
    deps.store.subscribe((after) => {
      deps.records.update(recordsAfter(deps.records.current(), this.before, after));
      this.before = after;
      this.show();
    });
  }

  request(request: ScreenRequest): void {
    this.overlay = overlayAfter(this.overlay, request);
    this.carryOut(request);
    // An open page stops the clock, and is not her pause.
    this.deps.store.dispatch({ type: this.overlay === null ? "wake" : "suspend" });
    this.show();
  }

  pageOpen(): boolean {
    return this.overlay !== null;
  }

  show(): void {
    const { store, settings, records, version } = this.deps;
    const state = store.state();
    // On every paint, so a new hint starts at its first step.
    const hintStep = this.hintPosition.at(state);
    this.deps.paint(state, hintStep);
    this.deps.render({
      state,
      hintStep,
      settings: settings.current(),
      records: records.current(),
      overlay: this.overlay,
      version,
    });
  }

  private carryOut(request: ScreenRequest): void {
    if (isForTheGame(request)) {
      this.deps.store.dispatch({ type: request.type });
      return;
    }
    switch (request.type) {
      case "open":
      case "close":
        break;
      case "hintStep":
        this.hintPosition.moveTo(request.step);
        break;
      case "newGame":
        void this.begin(request.level);
        break;
      case "restart":
        this.deps.games.restart();
        break;
      case "copyRecords":
        void this.copyRecords();
        break;
      case "reload":
        this.deps.reload();
        break;
      default:
        this.change(request);
    }
  }

  private async begin(level: LevelId): Promise<void> {
    const result = await this.deps.games.start(level);
    if (result === "runOut") {
      this.overlay = { kind: "noPuzzlesLeft", level };
      this.deps.store.dispatch({ type: "suspend" });
      this.show();
    } else if (result === "unavailable") {
      this.deps.unavailable(level);
    }
  }

  private async copyRecords(): Promise<void> {
    let copy: "done" | "failed" = "done";
    try {
      await this.deps.copy(recordsText(this.deps.records.current()));
    } catch {
      copy = "failed";
    }
    if (this.overlay?.kind === "menu") {
      this.overlay = { kind: "menu", copy };
      this.show();
    }
  }

  private change(request: SettingRequest): void {
    const { settings } = this.deps;
    if (request.type === "setTheme") {
      settings.update({ ...settings.current(), theme: request.theme });
      this.deps.applyTheme(request.theme);
    } else if (request.type === "setMistakes") {
      settings.update({ ...settings.current(), mistakesOn: request.on });
    } else {
      settings.update({ ...settings.current(), hintsOn: request.on });
    }
  }
}
