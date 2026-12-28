/**
 * The only door to `localStorage`. A refused call never throws into the app:
 * the caller is told, and it is kept as a problem for the on-device panel
 * (design.md §8, "Saving").
 */

export type StorageOperation = "read" | "write" | "remove";

export interface StorageProblem {
  readonly operation: StorageOperation;
  readonly key: string;
  readonly reason: string;
  /** How often this same problem has happened. */
  readonly times: number;
}

/** "Nothing stored" and "could not look" differ: only the first may be written over. */
export type StorageRead =
  | { readonly ok: true; readonly text: string | null }
  | { readonly ok: false };

export interface GuardedStorage {
  read(key: string): StorageRead;
  /** False when nothing was stored. */
  write(key: string, text: string): boolean;
  remove(key: string): boolean;
  /** Records a call that was deliberately not made, so it shows like any other. */
  note(operation: StorageOperation, key: string, reason: string): void;
  /** The latest distinct problems, oldest first. */
  problems(): readonly StorageProblem[];
}

type Backend = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEPT_PROBLEMS = 12;

/**
 * `open` is a function because merely naming `localStorage` can throw.
 * `onProblem` hears each distinct problem once, not once per tap.
 */
export function createGuardedStorage(
  open: () => Backend,
  onProblem: (problem: StorageProblem) => void = () => {},
): GuardedStorage {
  let problems: readonly StorageProblem[] = [];

  const note = (operation: StorageOperation, key: string, reason: string): void => {
    const same = (p: StorageProblem): boolean =>
      p.operation === operation && p.key === key && p.reason === reason;
    const earlier = problems.find(same);
    const problem = { operation, key, reason, times: (earlier?.times ?? 0) + 1 };
    problems = [...problems.filter((p) => !same(p)), problem].slice(-KEPT_PROBLEMS);
    if (earlier === undefined) {
      onProblem(problem);
    }
  };
  const attempt = (operation: StorageOperation, key: string, call: () => void): boolean => {
    try {
      call();
      return true;
    } catch (error) {
      note(operation, key, String(error));
      return false;
    }
  };

  return {
    read(key) {
      let text: string | null = null;
      const ok = attempt("read", key, () => {
        text = open().getItem(key);
      });
      return ok ? { ok, text } : { ok };
    },
    write: (key, text) => attempt("write", key, () => open().setItem(key, text)),
    remove: (key) => attempt("remove", key, () => open().removeItem(key)),
    note,
    problems: () => problems,
  };
}

/** One line for the panel. */
export function problemLine(problem: StorageProblem): string {
  const often = problem.times > 1 ? ` ×${problem.times}` : "";
  return `storage ${problem.operation} refused: ${problem.reason} (${problem.key})${often}`;
}
