/** Asks the browser not to clear this app's storage (design.md §8). */

export type KeepAnswer = "granted" | "refused" | "not supported";

interface Host {
  readonly storage?: Partial<Pick<StorageManager, "persist">>;
}

export async function askToKeepStorage(host: Host = navigator): Promise<KeepAnswer> {
  if (host.storage?.persist === undefined) {
    return "not supported";
  }
  try {
    return (await host.storage.persist()) ? "granted" : "refused";
  } catch {
    return "refused";
  }
}
