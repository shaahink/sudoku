// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { createNotice } from "./notice";

function rig() {
  const app = document.createElement("main");
  const notice = createNotice(app);
  const line = app.querySelector(".notice") as HTMLElement;
  return { notice, line };
}

describe("the notice line", () => {
  it("is not shown until there is something to say", () => {
    expect(rig().line.hidden).toBe(true);
  });

  it("shows what it is given and goes when that is withdrawn", () => {
    const { notice, line } = rig();
    notice.show("save", "Not saved");
    expect([line.hidden, line.textContent]).toEqual([false, "Not saved"]);
    notice.clear("save");
    expect(line.hidden).toBe(true);
  });

  it("keeps the first showing, and shows the next when the first goes", () => {
    const { notice, line } = rig();
    notice.show("save", "Not saved");
    notice.show("aside", "Set aside");
    expect(line.textContent).toBe("Not saved");
    notice.clear("save");
    expect(line.textContent).toBe("Set aside");
  });
});
