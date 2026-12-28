import { execSync } from "node:child_process";
import { defineConfig } from "vitest/config";

/** A release is stamped by CI from its tag. Anything else names its commit. */
function appVersion(): string {
  const stamped = process.env["APP_VERSION"];
  if (stamped !== undefined && stamped !== "") {
    return stamped;
  }
  try {
    return `dev-${execSync("git rev-parse --short HEAD").toString().trim()}`;
  } catch {
    return "dev";
  }
}

export default defineConfig({
  define: { APP_VERSION: JSON.stringify(appVersion()) },
  build: { target: "es2023" },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
