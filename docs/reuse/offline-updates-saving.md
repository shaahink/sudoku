# Offline, updates and saving

Assessed 28 Dec 2026 by reading source through the GitHub API. Nothing was cloned or run.

> Raw material, not the contract. The "Recommended shape" below was written by an agent that saw only this area. Where it differs from `design.md`, `design.md` wins; `README.md` in this folder lists the differences.

## What we need from this area

- The whole app, the engine and the puzzle bank work offline after the first load, on one phone with no server (D3, section 8 Offline).
- A new version installs and waits. It is never applied by itself, and it is applied only when she comes back to the app, never mid-game (D19).
- The app checks for a new version each time it becomes visible, and at most every five minutes (D19).
- The game is saved after every command. Elapsed time is written when the app is hidden, so an iOS kill does not lose the running stretch (section 8 Saving, D18).
- Three separate versioned keys (game, records, settings). A newer-than-known save is left alone and never overwritten. Old saves from earlier releases load (D18, section 7 item 6).
- Standard tools only, no workaround tied to one iOS version (D9). Tooling is vite-plugin-pwa in the mode where a new version waits (D27).

## Sources

| Repo | Licence | Commit read | What we may do |
| --- | --- | --- | --- |
| choganhq/chogan | MIT | e00fdc4507eb11cf9e070bb4d758a67067ff8ebe | Copy or adapt, up to 50 lines per part. MIT needs the copyright and permission notice to travel with copied text; its LICENSE file was not opened |
| medmunds/puzzles-web | MIT | 24624baecd521fa03b41ac5505cdea622372a4ae | Copy or adapt, same notice rule |
| axmbo/sudoku-pwa | MIT | f4b39c0e7307a2fe40ca195dc0650790f78e1461 | Copy or adapt the code. Its ADR is Portuguese prose, so paraphrase it |
| TN1ck/super-sudoku | MIT | cc0534fcadfc5260c2dc7b3147f8732e94622ce5 | Copy or adapt, same notice rule |
| vite-pwa/vite-plugin-pwa (extra, to check option names and the page-side register code) | MIT | e23e1a52d70d94274b5456ed85ac2e122c750377 | Use as the tool. Options checked in `src/types.ts` and `src/client/build/register.ts` |

## Parts

### P1 - Service worker: install, wait, take over only on request
- **Source:** choganhq/chogan, `www/sw.js` (lines 77-88 and 90-96), MIT
- **Kind:** copy
- **What it does:** The install step fills a new versioned cache from the network, and it does not call `skipWaiting` on install, so a new version waits. The page sends a `skipWaiting` message when it chooses to take over. The activate step deletes every older cache and claims open pages.
- **Excerpt:** (Persian comment lines inside the install and message blocks are left out; the code is verbatim)
  ```js
  self.addEventListener('install', (event) => {
    event.waitUntil(
      buildList()
        .then((list) => caches.open(CACHE).then((c) => c.addAll(list.map((u) => new Request(u, { cache: 'reload' })))))
    );
  });

  self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'skipWaiting') self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys()
        .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
        .then(() => self.clients.claim())
    );
  });
  ```
- **Shaped for us:** This is the hand-written version. We will use vite-plugin-pwa's generated worker (part P3) instead, which has the same wait-and-message shape: `shell/src/sw.ts`. Keep the rule that `install` never calls `skipWaiting`. Keep the message name in one constant shared by `sw.ts` and `shell/src/update.ts`. The cache name is set by the plugin's build, so no `CACHE` constant is needed by hand.
- **Risks:** Chogan's `fetch` handler is cache-first with `ignoreSearch: true` (`sw.js` line 105). A waiting version does not serve requests until it activates, so the page keeps running the old files until the reload. That is the intended behaviour. The message is a plain `{type: 'skipWaiting'}` (lowercase here) whereas puzzles-web uses `SKIP_WAITING`. Pick one spelling and use it in both files.

- **Verified:** confirmed - excerpt matches `www/sw.js` lines 77-96 with the Persian comments elided; the install step has no `skipWaiting`, the message handler is at 86-88, the activate step at 90-96, and the cache-first `fetch` with `ignoreSearch: true` is at line 105 as stated.

### P2 - Page side: one reload, update checks on load and on becoming visible
- **Source:** choganhq/chogan, `www/lib/chogan.js` (lines 6926-6978), MIT
- **Kind:** copy
- **What it does:** Registers `sw.js` with `updateViaCache: 'none'` after load. Reloads once when the controller changes, but only if a controller existed before (so a first install does not reload). Sends `skipWaiting` to the waiting worker and falls back to a reload after 2.5 s. Runs `reg.update()` on load and again when the page becomes visible, no more often than every 5 minutes, and stops checking once an update is already offered.
- **Excerpt:** (a selection from lines 6937-6978, verbatim. Lines between the runs, and the Persian comments, are left out and shown as `// …`)
  ```js
        sw.addEventListener('controllerchange', function () {
          if (!hadController) return;
          reload();
        });
        var U = Chogan.updates, regOk, regFail;
        var apply = function (worker) {
          worker.postMessage({ type: 'skipWaiting' });
          // اگر به هر دلیل کنترل‌کننده عوض نشد، دست کاربر خالی نماند
          setTimeout(reload, 2500);
        };
        var offer = function (worker) {
          if (offered || !worker) return;
          offered = true;
          ui.updateBar(function () { apply(worker); });
        };
        // the Profile's check (#788) shares this registration, its bar and its button
        U.supported = true; U.sw = sw; U.onFound = offer; U.onApply = apply;
        U.ready = new Promise(function (ok, fail) { regOk = ok; regFail = fail; });
        U.ready.catch(function () {});
        global.addEventListener('load', function () {
          sw.register('sw.js', { scope: './', updateViaCache: 'none' }).then(function (reg) {
            regOk(reg);
            if (reg.waiting) U.found(reg.waiting);
            reg.addEventListener('updatefound', function () {
              var w = reg.installing;
              if (!w) return;
              w.addEventListener('statechange', function () {
                // …
                if (w.state === 'installed') U.found(w);
              });
            });
            reg.update();
            // …
            var last = Date.now();
            document.addEventListener('visibilitychange', function () {
              if (document.hidden || offered || Date.now() - last < 300000) return;
              last = Date.now();
              reg.update();
            });
          }).catch(function (e) { regFail(e); /* … */ });
        });
  ```
- **Shaped for us:** Our version is in `shell/src/update.ts` (see the Recommended shape). Keep the three ideas: the `hadController` guard, the single `reloading` flag, and the 5-minute gap on visibility. Drop the Profile button, the `ui.updateBar` offer and the install bar, because our rule is no prompt. The `2500` fallback and the `300000` gap become named constants.
- **Risks:** `updateViaCache: 'none'` is passed by chogan's own registration. vite-plugin-pwa's Workbox registration passes only `scope` and `type` (verified in `src/client/build/register.ts`, `new Workbox('__SW__', { scope: '__SCOPE__', type: '__TYPE__' })`), so with the plugin the `Cache-Control` header on `sw.js` is the only protection. The design's `vercel.json` plan covers this, but it has to be checked on the deployed URL.

- **Verified:** confirmed - excerpt matches `www/lib/chogan.js` 6937-6978 with elisions; the `hadController` guard (6931, 6938), the 2500 ms fallback (6945), `updateViaCache: 'none'` (6957) and the 300000 ms gap (6973) are as stated.

### P3 - The standard tool: vite-plugin-pwa in `prompt` mode with injectManifest
- **Source:** medmunds/puzzles-web, `vite.config.ts` (lines 625-650) and `src/sw.ts` (lines 17-23 and 74-79); option names checked in vite-pwa/vite-plugin-pwa `src/types.ts` (lines 259-313) and `src/client/build/register.ts`. All MIT
- **Kind:** adapt
- **What it does:** puzzles-web uses `VitePWA` with `registerType: "prompt"`, `injectRegister: null` (registration is done in its own `main.ts`), `strategies: "injectManifest"` with `srcDir: "src"` and `filename: "sw.ts"`, and a `globPatterns` list that includes the wasm. Its `sw.ts` precaches the build manifest, handles a message that calls `skipWaiting`, and deletes outdated caches. The plugin's own types confirm `registerType?: 'prompt' | 'autoUpdate'` (types.ts line 313), `strategies?: 'generateSW' | 'injectManifest'` (line 275), `srcDir` (259), `filename` (267) and `injectRegister` (300).
- **Excerpt:** (puzzles-web `vite.config.ts` lines 625-650, verbatim)
  ```ts
        VitePWA({
          injectRegister: null, // registered in main.ts
          manifest: {
            name: env.VITE_APP_NAME || "Puzzles web app",
            short_name: "Puzzles",
            background_color: "#e8f3ff", // --wa-color-brand-fill-quiet (page bg)
            theme_color: "#d1e8ff", // --wa-color-brand-fill-normal (app bar)
          },
          registerType: "prompt",
          pwaAssets: {
            image: "public/favicon.svg",
          },
          strategies: "injectManifest",
          srcDir: "src",
          filename: "sw.ts",
          injectManifest: {
            // enableWorkboxModulesLogs: true, // see workbox logging in production
            globIgnores: ["404.html", "**/unsupported*.{html,css,js}"],
            globPatterns: [
              // Include all help files, icons, etc.
              // But include wasm's only for the intended puzzles (skip nullgame, etc.)
              "**/*.{css,html,js,json,png,svg}",
              `assets/@(${puzzleIds.join("|")})*.wasm`,
            ],
          },
        }),
  ```
  And `src/sw.ts` (verbatim, lines 17-23 and 74-79):
  ```ts
  self.addEventListener("message", (event) => {
    switch (event.data?.type) {
      case "SKIP_WAITING":
        event.waitUntil(self.skipWaiting());
        break;
    }
  });
  ```
  ```ts
  cleanupOutdatedCaches();
  addPlugins([progressPlugin]);
  precacheAndRoute(manifest, {
    // All URL parameters are handled locally:
    ignoreURLParametersMatching: [/.*/],
  });
  ```
- **Shaped for us:** Complete minimal configuration for `shell/vite.config.ts`:
  ```ts
  import { defineConfig } from 'vite';
  import { VitePWA } from 'vite-plugin-pwa';

  export default defineConfig({
    plugins: [
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        manifest: {
          name: 'Sudoku (working name, D35 open)',
          short_name: 'Sudoku',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          background_color: '#000000',
          theme_color: '#000000',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          ],
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,json,png,svg,webmanifest,wasm}'],
        },
      }),
    ],
  });
  ```
  The icons must exist in `shell/public/`. The configuration has no `devOptions`, so there is no service worker in `vite dev`. The gate's offline check runs on the built output. Our `shell/src/sw.ts`:
  ```ts
  /// <reference lib="webworker" />
  import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

  declare let self: ServiceWorkerGlobalScope;

  self.addEventListener('message', (event) => {
    if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
  });

  cleanupOutdatedCaches();
  precacheAndRoute(self.__WB_MANIFEST, {
    ignoreURLParametersMatching: [/.*/],
  });
  ```
  No `progressPlugin` and no `addPlugins` at first. The fetch-to-cache mode is handled in the Risks below. Add the `workbox-precaching` dependency at the pinned version.
- **Risks:** Two open points. (1) The plugin's `controlling` listener reloads the page by itself when the worker takes over, which would double the reload in part P4. Pass `onNeedReload: () => {}` to `registerSW` so only our reload runs. (2) Workbox precaching does not obviously fetch with `cache: 'reload'`, which chogan needed for issue #482. This is not verified here. See Open questions.

- **Verified:** confirmed - the config excerpt matches `medmunds/puzzles-web` `vite.config.ts` 625-650 and the `sw.ts` excerpts at 17-23 and 74-79; in `vite-pwa/vite-plugin-pwa` `src/types.ts` the options are at srcDir 259, filename 267, strategies 275, injectRegister 300 and registerType 313, all as stated.

### P4 - Return-to-app: apply a waiting version before she touches anything
- **Source:** choganhq/chogan, `www/lib/chogan.js` (lines 6971-6976), MIT; and the `registerSW` prompt branch in vite-pwa/vite-plugin-pwa `src/client/build/register.ts`, MIT
- **Kind:** adapt
- **What it does:** Chogan checks for an update when the page becomes visible, skipping the check if an update is already offered. The plugin's prompt branch calls `onNeedRefresh` when a worker is waiting, and `updateSW()` sends the `skipWaiting` message to the waiting worker. Combining these with our rule gives: a waiting version is only applied on a visible transition, and the game is always paused by then (the hide handler in P8 pauses it).
- **Excerpt:** (chogan.js lines 6971-6976, verbatim, with the Persian comment above them left out)
  ```js
            var last = Date.now();
            document.addEventListener('visibilitychange', function () {
              if (document.hidden || offered || Date.now() - last < 300000) return;
              last = Date.now();
              reg.update();
            });
  ```
- **Shaped for us:** `shell/src/update.ts` (new file), imported once from `shell/src/main.ts`:
  ```ts
  import { registerSW } from 'virtual:pwa-register';

  const RECHECK_MS = 5 * 60 * 1000;
  const FALLBACK_RELOAD_MS = 2500;

  const hadController = navigator.serviceWorker?.controller != null;
  let reloading = false;
  let waiting = false;
  let lastCheck = Date.now();
  let registration: ServiceWorkerRegistration | undefined;

  function reloadOnce(): void {
    if (reloading) return;
    reloading = true;
    location.reload();
  }

  const updateSW = registerSW({
    onRegisteredSW(_swUrl, reg) {
      registration = reg;
    },
    onNeedRefresh() {
      waiting = true;
    },
    onNeedReload() {},
    onRegisterError(error) {
      console.warn('service worker not registered; the app still runs', error);
    },
  });

  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (hadController) reloadOnce();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (waiting) {
      void updateSW();
      setTimeout(reloadOnce, FALLBACK_RELOAD_MS);
      return;
    }
    if (registration && Date.now() - lastCheck >= RECHECK_MS) {
      lastCheck = Date.now();
      void registration.update();
    }
  });
  ```
  Nothing here shows a prompt. The game never reloads on its own: `reloadOnce` runs only from a visible transition or a `controllerchange` that follows one. Check that the game pauses on hide before this runs (P8). `hadController` is captured at module load.
- **Risks:** (1) If a worker is already waiting when the page loads, it is not certain the plugin raises `onNeedRefresh` at registration. Then the waiting version is applied only at the next visible transition, not on cold launch. Check on the device. (2) The 2.5 s fallback can reload while she is looking at the page, but only on a visible transition, so it is acceptable. (3) `updateSW()` posts `SKIP_WAITING` to the registration's waiting worker, so it must not be called when `waiting` is false.

- **Verified:** confirmed - chogan.js 6971-6976 is verbatim; `register.ts` sends the waiting-worker message (line 53), calls `onNeedRefresh` (line 99), and builds its Workbox with only `scope` and `type` (line 43), with no `updateViaCache`.

### P5 - Versioned envelope and a compact serializer for the game snapshot
- **Source:** axmbo/sudoku-pwa, `src/domain/serialize.ts` (lines 8-9, 19-25, 225-236), MIT; `docs/adr/0004-persistencia-local.md` (lines 26-29, paraphrased), MIT
- **Kind:** adapt
- **What it does:** Each saved value is `{ schemaVersion, data }`. Reading refuses a value that is not JSON or is not an object (`invalid-data`) and a value above the app's own version (`future-version`), and never writes over either. The game is written as an 81-character string for the givens, values and solution, with `.` for an empty cell. Each cell's notes are a 9-bit mask. The ADR adds: a value that fails validation is moved to `corrupt:<key>:<date>` and the app starts clean, and the game is written at each move and never later than `visibilitychange` (hidden) and `pagehide`.
- **Excerpt:** (verbatim)
  ```ts
  /** Versão do formato serializado da partida (ADR 0004). */
  export const GAME_FORMAT_VERSION = 1;
  ```
  ```ts
  function gridText(cells: readonly (number | null)[]): string {
    return cells.map((value) => (value === null ? '.' : String(value))).join('');
  }

  function notesMask(notes: Notes): number {
    return notes.reduce((mask, digit) => mask | (1 << (digit - 1)), 0);
  }
  ```
  ```ts
  export function deserializeGame(input: unknown): Result<Game, DeserializeRefusal> {
    const envelope = parseEnvelope(input);
    if (!isRecord(envelope)) {
      return { ok: false, reason: 'invalid-data' };
    }
    const { schemaVersion } = envelope;
    if (!Number.isInteger(schemaVersion) || (schemaVersion as number) < 1) {
      return { ok: false, reason: 'invalid-data' };
    }
    if ((schemaVersion as number) > GAME_FORMAT_VERSION) {
      return { ok: false, reason: 'future-version' };
    }
  ```
- **Shaped for us:** Put the save code in Rust, in `crates/game/src/save/` (`game` may depend on `serde`, design section 3). The wasm binding exposes `save_game(&State) -> String` and `load_game(&str) -> Result<State, SaveError>`, so the shell only stores strings. Declare `pub const GAME_SAVE_VERSION: u32 = 1;` and `pub enum SaveError { Invalid, Newer { found: u32 }, Inconsistent }`. The envelope for the game key, serialized by serde:
  ```json
  {"schemaVersion":1,"data":{"puzzle":{"givens":"53..7....","solution":"534678912...","difficulty":"master","seed":"...","generatorVersion":1},"values":"53..7....","notes":[0,0,...],"undo":[],"mistakes":0,"hintsUsed":0,"elapsedMs":0,"selected":null,"notesMode":false}}
  ```
  The string grid and 9-bit note masks match the design's `Candidates` type (section 3). Records and settings get their own envelopes with the same `schemaVersion` field, in the keys `sudoku.game`, `sudoku.records`, `sudoku.settings`. Corrupt values go to `corrupt:<key>:<ISO time>`.
- **Risks:** The axmbo format stores the list of moves and rebuilds state by replaying them, which conflicts with our snapshot rule (see Conflicts). Its replay check is a good idea to keep in a smaller form (P5's `inconsistent-data`): after load, every given must still match the puzzle and the values must be a legal partial fill. That check is ours to design, not copied.

- **Verified:** confirmed - `serialize.ts` lines 8-9, 19-25 and 225-236 match; the `invalid-data` and `future-version` refusals, the 81-character grid check and the 9-bit note mask (0..511) are in the source; ADR 0004 lines 26-29 hold the envelope, the `corrupt:<chave>:<data>` rule and the visibilitychange/pagehide timing rule. The ADR is in Portuguese and is paraphrased. Conflicts item 2 in this file misstates the ADR's reasons (see Verification).

### P6 - Migration steps that never delete what they cannot convert
- **Source:** choganhq/chogan, `www/lib/chogan.js` (lines 279-289 and 405-417), MIT
- **Kind:** copy
- **What it does:** One stamp numbers the shape of each store. `migrateSaves` runs `steps[n]` for each version below the target, stamps after each step, stops on the first thrown error so that the stamp before the failing step is kept, and leaves a save newer than the app untouched. A stamp that is not a number counts as shape 0.
- **Excerpt:** (verbatim, the English comment lines and the constants)
  ```js
    // 1.0.0 promises that an update never loses a player's progress, and the saved shapes
    // are plain JSON with nothing to say which release wrote them. SCHEMA numbers the shape
    // of everything under `chogan.`. Shape 0 is every release up to 0.35.0 (no key at all);
    // shape 1 is the same data with the number stamped. A change that renames or reshapes a
    // key adds MIGRATIONS[n], which turns shape n into n+1 and must tolerate data it does
    // not recognise, never rename a key without it, and never delete what it cannot convert.
    // A save from a newer app than this one (a downgrade, an older F-Droid build) is left
    // alone and not stamped over.
    var SCHEMA = 3;
    var SCHEMA_KEY = NS + '.' + APP + '.schema';
    var MIGRATIONS = [];
  ```
  ```js
    function migrateSaves(io, target, steps) {
      var cur = parseInt(io.get(SCHEMA_KEY), 10);
      if (!(cur >= 0)) cur = 0;
      if (cur > target) return { from: cur, to: cur, status: 'newer' };
      var from = cur;
      while (cur < target) {
        // a step that throws stops here and the stamp stays, so the next launch retries it
        // on data that earlier steps already converted
        try { if (steps[cur]) steps[cur](io); } catch (e) { return { from: from, to: cur, status: 'failed' }; }
        cur++;
        io.set(SCHEMA_KEY, String(cur));
      }
      return { from: from, to: cur, status: cur === from ? 'current' : 'migrated' };
    }
  ```
- **Shaped for us:** This is the rule set for the Rust migrations in `crates/game/src/save/migrate.rs`. Write `pub fn migrate(value: serde_json::Value, from: u32) -> Result<serde_json::Value, SaveError>`, one arm per version: `match from { 1 => v1_to_v2(value), _ => Err(SaveError::Invalid) }`. Each step is a pure function over `serde_json::Value`. The shell runs the migration on the string, and only writes back when it returns `Ok`. Before writing the migrated value, the shell copies the old string to `sudoku.backup.<key>.v<N>`, which is our addition and matches design D18. A `Newer` result is read-only, and the shell shows the "reload the app" message from D18 / the ADR.
- **Risks:** chogan's rule "a step that throws keeps the stamp before it" depends on each step being idempotent on data it has partly converted. The Rust version should write the stamp only after the whole migration returns `Ok`, because a `Result` cannot be half-applied.

- **Verified:** confirmed - chogan.js 279-289 and 405-417 are verbatim; `SCHEMA = 3`, the 'shape 0 is every release up to 0.35.0' comment, the stamp-after-each-step loop, the failed-step rule and the newer-save guard all match.

### P7 - Old saves kept as fixtures and loaded by a test
- **Source:** choganhq/chogan, `tools/tests/save-schema.js` (lines 38-50, 76-86), MIT; the fixture file `tools/fixtures/old-saves.json` is referenced there and was not opened
- **Kind:** adapt
- **What it does:** One fixture holds the real saved keys written by each of three past releases after one scripted session. The test boots the current core against each set of keys in a sandbox with a fake `localStorage`, and asserts the values read back, that no key is lost, that a second launch changes nothing, that a fresh install is stamped, that a newer stamp is kept, and that a garbled stamp counts as shape 0.
- **Excerpt:** (verbatim)
  ```js
    function testSaveSchema() {
      head('Saved data: schema stamp and old saves (#1000)');
      const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fixtures/old-saves.json'), 'utf8'));
      const tags = Object.keys(fx);
      ok(tags.length >= 3, 'the fixture holds saves from at least three releases (' + tags.join(', ') + ')');
      for (const tag of tags) {
        const keys = fx[tag].keys;
        ok(Object.keys(keys).length >= 8 && !('chogan.app.schema' in keys), tag + ': an old save has its keys and no schema stamp');
        const { C, ls } = boot(keys);
        const r = C.schema.result;
        ok(r.status === 'migrated' && r.from === 0 && r.to === C.schema.version, tag + ': it is recognised as shape 0 and brought to the current one (' + JSON.stringify(r) + ')');
        ok(ls['chogan.app.schema'] === String(C.schema.version), tag + ': the stamp is written (' + ls['chogan.app.schema'] + ')');
  ```
  ```js
        // a second launch has nothing to do and changes nothing
        const snap = JSON.stringify(ls);
        const again = boot(ls);
        ok(again.C.schema.result.status === 'current', tag + ': the next launch finds it current');
  ```
- **Shaped for us:** Commit one file per schema version, named `crates/game/tests/fixtures/saves/game.v1.json`, `records.v1.json`, `settings.v1.json`. Each holds the exact JSON string that version wrote, plus the expected values in a sidecar `*.expect.json`. A native test in `crates/game/tests/save_fixtures.rs` uses `include_str!` to load every fixture and asserts that `load_game` migrates it to the current version, that the values read back, and that a second `load` after `save` is byte-identical. The "newer" and "garbled" cases become plain unit tests. The full gate (design section 7) runs this test.
- **Risks:** Fixtures written by a real session are the only evidence of old shapes, so the one for each version must be captured before its code changes. Our fixtures are made by hand until the first real release, so they must be labelled as such.

- **Verified:** confirmed - `tools/tests/save-schema.js` 38-50 and 76-86 match the excerpt and the listed assertions; `old-saves.json` holds three release tags (v0.4.2, v0.20.0, v0.28.0), so 'three releases' is right. The claim that the keys come from one scripted session and are 'real' was not checked.

### P8 - Flush on hide, never throttle the game save, and guard storage calls
- **Source:** TN1ck/super-sudoku, `src/pages/Game.tsx` (lines 484-485 and 523-530) and `src/utils/storage.ts` (lines 13-23), MIT; choganhq/chogan, `www/lib/chogan.js` (lines 6431-6436), MIT
- **Kind:** adapt
- **What it does:** super-sudoku throttles the save to every 2 seconds and flushes the pending write on `pagehide`, and on unmount. It also pauses the game on `visibilitychange` to hidden. Its storage wrappers catch the exception a full or blocked `localStorage` throws and return `false`, so the page keeps working. Chogan writes the pause on `visibilitychange` and `pagehide`, and resumes on `pageshow` when the page came back from the cache.
- **Excerpt:** (verbatim)
  ```ts
  // Save every 2 seconds.
  const throttledSave = throttle(localStoragePlayedSudokuRepository.saveSudokuState, 2000);
  ```
  ```ts
    useEffect(() => {
      const flushSave = () => throttledSave.flush();
      window.addEventListener("pagehide", flushSave);
      return () => {
        window.removeEventListener("pagehide", flushSave);
        flushSave();
      };
    }, []);
  ```
  ```ts
  export function safeSetStorageItem(key: string, value: string): boolean {
    if (typeof localStorage === "undefined") {
      return false;
    }
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (error) {
      console.warn(`Failed to write localStorage key "${key}":`, error);
      return false;
    }
  }
  ```
- **Shaped for us:** `shell/src/persistence/store.ts`. Write the game key directly after each command, with no throttle, because it is small (the design caps the undo stack). Add the hide write, which is what the ADR asks for:
  ```ts
  export function flushOnHide(getSnapshot: () => string): void {
    const flush = () => {
      safeSetStorageItem('sudoku.game', getSnapshot());
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    window.addEventListener('pagehide', flush);
  }
  ```
  The snapshot must already include the running stretch of elapsed time. The reducer's `Pause` command with `now_ms` (design section 5) is what adds it, so the hide handler should send `Pause` first and then take the snapshot. The shell asks for `navigator.storage.persist()` once after the first finished game, as the ADR says, and reads the answer only for the panel. The storage wrappers from `storage.ts` are copied as `safeGetStorageItem`, `safeSetStorageItem` and `safeParseJson` in `shell/src/persistence/safe.ts`.
- **Risks:** `pagehide` is not guaranteed on every iOS kill, which is why the hidden write is the important one. A write that fails (quota) is only logged by these wrappers. The game must then show something, or a quota failure is silent. The 2 s throttle in super-sudoku is the same kind of loss that the design's "written after every command" rule rejects.

- **Verified:** confirmed - super-sudoku `Game.tsx` 484-485 (2-second throttle) and 523-530 (pagehide flush) match; `storage.ts` 13-23 match; `Game.tsx` 297-314 pauses on hidden as stated; chogan.js 6431-6436 (pause hooks) and 6437-6446 (pageshow resume) match.

## Recommended shape for our build

Files to create (none exist yet):

- `shell/vite.config.ts`: the configuration in P3, with `VitePWA` and `injectManifest`. The `name` stays a placeholder until D35.
- `shell/src/sw.ts`: the worker in P3, with the `SKIP_WAITING` message, `cleanupOutdatedCaches()` and `precacheAndRoute(self.__WB_MANIFEST, ...)`.
- `shell/src/update.ts`: the page logic in P4. Imported once from `shell/src/main.ts`. Constants `RECHECK_MS = 5 * 60 * 1000` and `FALLBACK_RELOAD_MS = 2500`.
- `shell/src/persistence/store.ts`: `flushOnHide(getSnapshot)` from P8, `readKey` and `writeKey` for the three keys.
- `shell/src/persistence/safe.ts`: `safeGetStorageItem`, `safeSetStorageItem`, `safeParseJson` from P8.
- `shell/public/`: `icon-192.png`, `icon-512.png`, referenced by the manifest in P3.
- `crates/game/src/save/mod.rs`: `GAME_SAVE_VERSION: u32 = 1`, `SaveError`, `save_game`, `load_game`, per P5.
- `crates/game/src/save/migrate.rs`: `migrate(value, from)` as a `match` on version, per P6. Empty until version 2 exists.
- `crates/game/tests/fixtures/saves/`: `game.v1.json`, `records.v1.json`, `settings.v1.json`, each with a sidecar `*.expect.json`.
- `crates/game/tests/save_fixtures.rs`: the fixture test in P7, run by the full gate.
- `vercel.json` (design section 8): the `Content-Type` header for `.wasm`, and `Cache-Control: no-cache` for `/sw.js`. The header is from the design, not from these sources. Check it on the deployed URL.

Configuration values: `RECHECK_MS = 300000`, `FALLBACK_RELOAD_MS = 2500`, `registerType: 'prompt'`, `injectRegister: null`, `strategies: 'injectManifest'`, `srcDir: 'src'`, `filename: 'sw.ts'`. Storage keys: `sudoku.game`, `sudoku.records`, `sudoku.settings`, backups `sudoku.backup.<key>.v<N>`, corrupt values `corrupt:<key>:<ISO time>`.

Page-side flow, in one place:

1. `main.ts` imports `update.ts`. The worker registers after load.
2. A new version installs and waits. `onNeedRefresh` sets `waiting`. Nothing is shown.
3. The game pauses on `visibilitychange` to hidden and writes the snapshot (P8).
4. On return, `visibilitychange` to visible: if `waiting`, `updateSW()` sends `SKIP_WAITING`, the new worker takes over, `controllerchange` fires and `reloadOnce()` reloads. Otherwise, if five minutes have passed, `registration.update()` runs.
5. After the reload the game loads from `sudoku.game`, which holds the paused state.

Saves: `loadGame(raw)` runs `readKey`, which returns `absent`, `ok`, `newer` or `corrupt`. `newer` leaves the key alone and shows the reload message. `corrupt` moves the value to `corrupt:<key>:<time>` and starts clean.

## Conflicts with design.md

1. **D18 and section 5: a snapshot, not the script.** section 5 says "What is stored on the phone is a snapshot, not the script." axmbo/sudoku-pwa stores the move list and rebuilds state by replaying it (`deserializeGame` and `replay`, `src/domain/serialize.ts`). We keep the snapshot. Its replay check is the idea we borrow, in a smaller form (P5).
2. **D18 says localStorage; axmbo ADR 0004 chose IndexedDB via idb-keyval.** Their reasons are a 5 MiB limit and possible Safari eviction. Our state is small and the design keeps it in localStorage, so D18 stands. The limit is real, though: super-sudoku issue #41 reports that storing a full state per completed puzzle hit the quota at about 908 games. Our records must be per-level summaries (best time, count), never a state per puzzle. Record this under D18 as a size rule.
3. **D19 and D27: `registerType: 'prompt'` with a manual apply.** Consistent with D27. But the plugin's client registration does not set `updateViaCache` (verified in `src/client/build/register.ts`), and the cache mode of its precache fetches is not verified. So the "fetched past the browser cache" part of D19 is not met by the standard plugin without extra work. Either add a Workbox plugin with `requestWillFetch` that sets `cache: 'reload'` (not verified, see Open questions), or accept the header-only protection and say so in D19.
4. **Section 8 "the service worker caches the app, the engine and the bank on first load":** the plugin precaches at install, which is the first load. Consistent, but the bank must be inside `globPatterns` (P3), or it is not cached.
5. **Section 7 "one saved file per schema version":** matches P7 with per-key fixtures. No conflict.

## Open questions

1. Where do the save migrations live: in `crates/game` (serde, pure, native tests, our recommendation) or in the shell (TypeScript, as chogan does)? The design does not say. Owner's call.
2. Does a version that is already waiting when the app cold-launches get `onNeedRefresh`? If not, it waits for the next visible transition, which is the design rule, but it should be checked on her phone.
3. Does Workbox's precache fetch use `cache: 'reload'`? chogan needed an explicit reload fetch (issue #482). A `requestWillFetch` plugin in `addPlugins` is the likely fix. Test it with a stale cache in the gate.
4. Does the iOS Home Screen app get the 7-day script-written storage eviction that the ADR notes for Safari? The ADR calls it unconfirmed. The design's `storage.persist()` call only helps if the app is exempt.
5. How big should the records key be before it needs a bound? Per-level summaries are small, but the bound is ours to set.

## Not verified

- Nothing was run. No build, no test, no device. Every claim is from reading the source at the commits above.
- The licence files (LICENSE) of the four sources and of vite-plugin-pwa were not opened. The MIT licence is from the GitHub API.
- chogan `tools/fixtures/old-saves.json` (the fixture data) was not opened. Only its use in `save-schema.js` was read.
- chogan `www/lib/chogan.js` was read only around the lines cited (registration, update bar, schema, backup, pause hooks). The other 7,000 lines were not read.
- puzzles-web `src/main.ts` (where its registration happens, since `injectRegister` is null) was not in the list and was not opened.
- puzzles-web `vite-env.d.ts` (the typing of `self.__WB_MANIFEST`) was not opened. The `precacheAndRoute(self.__WB_MANIFEST)` line in P3 assumes that typing is in place.
- super-sudoku's `localStoragePlayedSudokuRepository` is defined in another file that was not opened. Only the calls in `Game.tsx` and `storage.ts` were read.
- The `cache: 'reload'` behaviour of Workbox precaching is not verified. The `requestWillFetch` fix in Open question 3 is a proposal.
- Issue searches covered `choganhq/chogan`, `medmunds/puzzles-web`, `axmbo/sudoku-pwa` and `TN1ck/super-sudoku` with the terms stale, update, version, cache, save, saved, localStorage, lost, progress, iOS, Safari, storage and quota. No issue about iOS localStorage eviction or limits was found in any of them. The Safari/WebKit points come from code comments that cite WebKit bugs 277615 and 309386 (outside these trackers), and from the axmbo ADR.
- Issue numbers used: chogan #482 (stale cache, closed 2026-10-24), #1000 (1.0.0 promise, closed), #788 (update button, closed), #826 (update check hangs, closed), #1211 (export/import profiles, closed), #1683 (settings export/import, closed), #1378 and #1382 (clocks while the game is paused, closed); super-sudoku #41 (localStorage quota, closed 2026-11-18). The titles were confirmed; the bodies were read only for #482, #41 and #1000.
- The `vercel.json` header behaviour and the `Cache-Control` of `sw.js` on GitHub Pages or Vercel were not checked.

## Verification

- Checked: all licences through the GitHub licence endpoint (all MIT); every commit SHA in the sources table exists in its repo.
- Checked: every verbatim excerpt line by line and in order against the fetched source (whitespace ignored, elided comments allowed). Every verbatim excerpt matched. The 'Shaped for us' blocks are proposals, not excerpts, and were not treated as excerpts.
- Corrected: no excerpt was wrong, so none was replaced. No part breaks the licence rule (no GPL source is used here).
- Wrong, not rewritten: Conflicts item 2 says ADR 0004 chose IndexedDB for 'a 5 MiB limit and possible Safari eviction'. The ADR gives asynchronous access (no main-thread blocking), use from Workers, and one-transaction multi-key writes through setMany. The 5 MiB limit is listed as a localStorage fact, and eviction is listed for both options, so neither is the stated reason.
- Wrong-ish, not rewritten: Not verified lists #1378 and #1382 as 'clocks while the game is paused'. The issue titles say the clocks keep running while the rules are open or the app is in the background.
- Verified issue facts: chogan #482, #1000, #788, #826, #1211, #1683, #1378, #1382 are closed, and super-sudoku #41 is closed 2026-11-18 with a body that says about 908 games.
- Read in addition: medmunds/puzzles-web src/main.ts was fetched, but its registration and reload code was not read line by line.
- Could not check: the vite-plugin-pwa LICENSE text, the provenance of the chogan fixture data, and the vercel.json header behaviour (not a source claim).
