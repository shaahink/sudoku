import { execSync } from "node:child_process";
import { VitePWA } from "vite-plugin-pwa";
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

/**
 * Our own worker, `src/sw.ts`, built to `/sw.js` with the list of files to
 * store. The page registers it itself (`src/update.ts`), so no script is
 * injected, and the manifest is the one in `public/`.
 */
const offline = VitePWA({
  strategies: "injectManifest",
  registerType: "prompt",
  injectRegister: null,
  manifest: false,
  srcDir: "src",
  filename: "sw.ts",
  injectManifest: {
    injectionPoint: "self.BUILT_FILES",
    // A kind of file that is not named here is missing offline, silently.
    globPatterns: ["**/*.{html,js,css,wasm,png,svg,webmanifest,txt,json}"],
    // Not served by the host. One file that cannot be fetched fails the install.
    globIgnores: ["vercel.json"],
  },
});

export default defineConfig({
  plugins: [offline],
  define: { APP_VERSION: JSON.stringify(appVersion()) },
  build: { target: "es2023" },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
