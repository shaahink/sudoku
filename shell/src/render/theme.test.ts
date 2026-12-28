// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { applyTheme, resolveTheme } from "./theme";

describe("resolveTheme", () => {
  it("follows the phone until she picks one", () => {
    expect(resolveTheme("system", "dark")).toBe("dark");
    expect(resolveTheme("system", "light")).toBe("light");
    expect(resolveTheme("dark", "light")).toBe("dark");
    expect(resolveTheme("light", "dark")).toBe("light");
  });
});

function page() {
  return {
    theme: document.documentElement.dataset["theme"],
    colours: [...document.querySelectorAll("meta")].map((tag) => tag.content),
  };
}

describe("applyTheme", () => {
  beforeEach(() => {
    document.head.innerHTML = `
      <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000" />
      <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5f7f1" />`;
  });

  it("overrides the phone, theme colour included", () => {
    applyTheme("light");
    expect(page()).toEqual({ theme: "light", colours: ["#f5f7f1", "#f5f7f1"] });
    applyTheme("dark");
    expect(page()).toEqual({ theme: "dark", colours: ["#000000", "#000000"] });
  });

  it("hands the choice back to the phone", () => {
    applyTheme("light");
    applyTheme("system");
    expect(page()).toEqual({ theme: undefined, colours: ["#000000", "#f5f7f1"] });
  });
});
