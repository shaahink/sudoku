import { expect, it } from "vitest";
import { askToKeepStorage, type KeepAnswer } from "./keep-storage";

function answering(persist: () => Promise<boolean>): Promise<KeepAnswer> {
  return askToKeepStorage({ storage: { persist } });
}

it("reports what the browser answered, and never throws", async () => {
  expect(await answering(async () => true)).toBe("granted");
  expect(await answering(async () => false)).toBe("refused");
  expect(await answering(() => Promise.reject(new TypeError("no")))).toBe("refused");
  expect(await askToKeepStorage({})).toBe("not supported");
  expect(await askToKeepStorage({ storage: {} })).toBe("not supported");
});
