/**
 * The on-device panel (D25). There is no Mac to attach a debugger from, so
 * this is the only instrument on the real phone. It opens with five quick
 * taps on the level name and shows touch-to-paint times, the last engine
 * call, recent events, the version and what the phone says about storage.
 *
 * It also carries the two switches the phone check needs: whether keys act at
 * finger-down or at lift (D23), and the magnifier guard on or off.
 */

import { updateStatus } from "./update";

export interface Switches {
  readonly commitOn: "down" | "up";
  readonly guard: boolean;
}

export interface PanelDeps {
  readonly version: string;
  lastApplyMs(): number;
  onSwitch(switches: Switches): void;
}

export interface Panel {
  log(message: string): void;
  recordPaint(ms: number): void;
  switches(): Switches;
  toggle(): void;
}

const SWITCH_KEY = "sudoku.debug";
const DEFAULT_SWITCHES: Switches = { commitOn: "up", guard: true };
const KEPT_PAINTS = 30;
const KEPT_EVENTS = 12;

export function createPanel(deps: PanelDeps): Panel {
  let switches = readSwitches();
  let persisted = "unknown";
  const paints: number[] = [];
  const events: string[] = [];
  const { box, text, buttons } = buildBox();

  const refresh = (): void => {
    if (!box.hidden) {
      text.textContent = report({ deps, switches, persisted, paints, events });
    }
  };
  const change = (next: Switches): void => {
    switches = next;
    writeSwitches(next);
    deps.onSwitch(next);
    refresh();
  };
  addSwitches(buttons, () => switches, change);
  void storagePersisted().then((answer) => {
    persisted = answer;
    refresh();
  });

  return {
    log(message) {
      keep(events, `${clockTime()} ${message}`, KEPT_EVENTS);
      refresh();
    },
    recordPaint(ms) {
      keep(paints, ms, KEPT_PAINTS);
      refresh();
    },
    switches: () => switches,
    toggle() {
      box.hidden = !box.hidden;
      refresh();
    },
  };
}

function addSwitches(
  buttons: HTMLElement,
  current: () => Switches,
  change: (next: Switches) => void,
): void {
  addButton(buttons, "Down / lift", () => {
    change({ ...current(), commitOn: current().commitOn === "up" ? "down" : "up" });
  });
  addButton(buttons, "Guard", () => {
    change({ ...current(), guard: !current().guard });
  });
}

interface Box {
  readonly box: HTMLElement;
  readonly text: HTMLElement;
  readonly buttons: HTMLElement;
}

/** The hidden box, with the two buttons that need nothing but the box itself. */
function buildBox(): Box {
  const box = document.createElement("aside");
  box.className = "panel";
  box.hidden = true;
  const text = document.createElement("pre");
  const buttons = document.createElement("div");
  box.append(text, buttons);
  document.body.append(box);
  // At lift, because copying needs a user action and finger-down is not one.
  addButton(buttons, "Copy", () => {
    void navigator.clipboard?.writeText(text.textContent ?? "");
  });
  addButton(buttons, "Close", () => {
    box.hidden = true;
  });
  return { box, text, buttons };
}

/** Five taps within three seconds on an element that looks like a label. */
export function installSecretTap(target: HTMLElement, open: () => void): void {
  let taps: number[] = [];
  target.addEventListener("pointerup", (event) => {
    taps = [...taps.filter((at) => event.timeStamp - at < 3000), event.timeStamp];
    if (taps.length >= 5) {
      taps = [];
      open();
    }
  });
}

interface ReportInput {
  readonly deps: PanelDeps;
  readonly switches: Switches;
  readonly persisted: string;
  readonly paints: readonly number[];
  readonly events: readonly string[];
}

function report(input: ReportInput): string {
  const standalone = matchMedia("(display-mode: standalone)").matches ? "yes" : "no";
  return [
    `version      ${input.deps.version}`,
    `updates      ${updateLine()}`,
    `touch→paint  ${paintLine(input.paints)}`,
    `apply        ${input.deps.lastApplyMs().toFixed(2)} ms`,
    `keys act at  ${input.switches.commitOn === "up" ? "lift" : "finger-down"}`,
    `guard        ${input.switches.guard ? "on" : "off"}`,
    `storage kept ${input.persisted}`,
    `standalone   ${standalone}`,
    `viewport     ${innerWidth} × ${innerHeight} @ ${devicePixelRatio}x`,
    `safe area    ${safeArea()}`,
    "",
    ...input.events,
  ].join("\n");
}

function updateLine(): string {
  const { controlled, waiting, lastCheckAt, lastError } = updateStatus();
  const checked = lastCheckAt === null ? "never" : new Date(lastCheckAt).toTimeString().slice(0, 8);
  return `worker ${yesNo(controlled)}, waiting ${yesNo(waiting)}, checked ${checked}, ${lastError ?? "no error"}`;
}

function yesNo(value: boolean): string {
  return value ? "yes" : "no";
}

function paintLine(paints: readonly number[]): string {
  const last = paints.at(-1);
  if (last === undefined) {
    return "no touches yet";
  }
  const sorted = paints.toSorted((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? last;
  const worst = sorted.at(-1) ?? last;
  return `last ${last.toFixed(1)} · median ${median.toFixed(1)} · max ${worst.toFixed(1)} ms (n=${paints.length})`;
}

/** The real inset numbers, read from an element padded by them. */
function safeArea(): string {
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const insets = `t ${style.paddingTop} r ${style.paddingRight} b ${style.paddingBottom} l ${style.paddingLeft}`;
  probe.remove();
  return insets;
}

async function storagePersisted(): Promise<string> {
  try {
    const kept = await navigator.storage.persisted();
    return kept ? "yes" : "no";
  } catch {
    return "cannot tell";
  }
}

function addButton(parent: HTMLElement, label: string, onClick: () => void): void {
  const button = document.createElement("button");
  button.textContent = label;
  button.addEventListener("click", onClick);
  parent.append(button);
}

function keep<T>(list: T[], item: T, limit: number): void {
  list.push(item);
  if (list.length > limit) {
    list.shift();
  }
}

function clockTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

function readSwitches(): Switches {
  try {
    const stored = JSON.parse(localStorage.getItem(SWITCH_KEY) ?? "{}") as Partial<Switches>;
    return {
      commitOn: stored.commitOn === "down" ? "down" : DEFAULT_SWITCHES.commitOn,
      guard: stored.guard ?? DEFAULT_SWITCHES.guard,
    };
  } catch {
    return DEFAULT_SWITCHES;
  }
}

function writeSwitches(switches: Switches): void {
  try {
    localStorage.setItem(SWITCH_KEY, JSON.stringify(switches));
  } catch {
    // The switches are a convenience: losing them loses nothing of hers.
  }
}
