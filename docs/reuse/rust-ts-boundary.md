# Rust to TypeScript boundary and build

Assessed 28 Dec 2026 by reading source through the GitHub API. Nothing was cloned or run.

> Raw material, not the contract. The "Recommended shape" below was written by an agent that saw only this area. Where it differs from `design.md`, `design.md` wins; `README.md` in this folder lists the differences.

## What we need from this area

- One pure `apply(state, command) -> state` and one `hint(state)` call across a wasm boundary, with TypeScript types generated from the Rust types (design D13, D14, D27; §3 `wasm/`).
- Explicit initialisation of the module before first use, with the saved game able to paint first (design §6 "First paint", §3 "The saved game can paint before WebAssembly has loaded").
- Typed errors that reach the shell as exceptions, never as silent `null` (design §3 "Errors are typed enums"; §7 "no unwrap, expect or panic outside tests").
- Time and randomness enter the core as data, never read inside it (design §3 "Time is not a seam: the shell passes `now_ms` inside the command"; §3 `engine` "no clock, no randomness it does not receive").
- A small, reproducible artefact: release profile, `wasm-pack` output into the shell, a gate that proves the output is current (design §7 "download-size and launch-time budgets"; D20 build on the owner's machine or in CI, Vercel does not compile Rust).
- The binding crate is the only place web crates live. `engine`, `game` and `bankgen` stay free of `wasm-bindgen`, `tsify` and `serde-wasm-bindgen` (design §3 dependency rule; §7 boundary gate).
- Offline and update behaviour on iOS: a new version waits until she is told, and the service worker precaches the wasm (design D19, §8 Offline and Updates, D27 `vite-plugin-pwa`).

## Sources

| Repo | Licence | Commit read | What we may do |
| --- | --- | --- | --- |
| FreakeyPlays/puzzles | MIT | 417ed25db7dda611272722601e4c1c76ece05761 | Copy or adapt, with the MIT notice kept. Its `sudoku-core` is a stub (see Not verified), so only the binding is useful |
| huangsam/rustoku | MIT | aab75632620e4fd07af06974cb1c96279ea4a80d | Copy or adapt, with the MIT notice kept |
| MathiasLengler/sudoku | MIT | 468b6e872c5d4eb7a4734d4e50d746c3bb35cfe0 | Copy or adapt, with the MIT notice kept. Comparison only; its binding is a stateful class and uses threads we do not want |
| medmunds/puzzles-web | MIT | 24624baecd521fa03b41ac5505cdea622372a4ae | Copy or adapt, with the MIT notice kept. Its wasm is Emscripten C, not Rust, so only the loader and service-worker patterns transfer |

## Parts

### P1 - Minimal binding crate manifest
- **Source:** FreakeyPlays/puzzles, `packages/sudoku-wasm/Cargo.toml` (also `packages/sudoku-core/Cargo.toml`), MIT
- **Kind:** adapt
- **What it does:** Declares the wasm binding as a `cdylib` (plus `rlib`) that depends on the pure core by path, and pins `wasm-bindgen`, `serde` with derive, `serde-wasm-bindgen`, and `tsify-next` with the `js` feature. It has no release profile of its own.
- **Excerpt:**
```toml
[package]
name = "sudoku-wasm"
version = "0.2.0"
edition = "2024"
license = "MIT"

[lib]
crate-type = ["cdylib", "rlib"]

[dependencies]
sudoku-core = { path = "../sudoku-core" }
getrandom = { version = "0.4", features = ["wasm_js"] }
wasm-bindgen = "0.2.122"
serde = { version = "1.0.228", features = ["derive"] }
strum = { version = "0.28.0", features = ["derive"] }
serde-wasm-bindgen = "0.6.5"
tsify-next = { version = "0.5.6", features = ["js"] }
```
- **Shaped for us:** Create `crates/wasm/Cargo.toml`. Keep `edition = "2024"`, `crate-type = ["cdylib", "rlib"]`, `wasm-bindgen = "0.2.122"`, `serde = { version = "1.0.228", features = ["derive"] }`, `serde-wasm-bindgen = "0.6.5"`, `tsify-next = { version = "0.5.6", features = ["js"] }`. Replace `sudoku-core` with `engine = { path = "../engine" }` and `game = { path = "../game" }`. Drop `getrandom` and `strum`: our core needs no entropy (see P3 and the Recommended shape) and we do not need the `Display` derive. Add `publish = false`, and `[lints] workspace = true` (design §7 per-crate opt-in). Do not let `game` or `engine` depend on any of the wasm crates.
- **Risks:** `tsify-next` pulls in `wasm-bindgen`. If `game` derives `Tsify`, the boundary rule in design §3 fails (see Conflicts). The versions above are FreakeyPlays' pins; they are not checked against crates.io from here.

- **Verified:** confirmed - the excerpt matches `packages/sudoku-wasm/Cargo.toml` line for line; `packages/sudoku-core/Cargo.toml` exists and is MIT.

### P2 - getrandom wasm backend flag (only if a crate ever links getrandom)
- **Source:** FreakeyPlays/puzzles, `.cargo/config.toml`, MIT
- **Kind:** adapt
- **What it does:** Selects the browser-crypto backend for `getrandom` 0.3 and later on the wasm32 target only, so native builds and tests are unchanged. The file's own comment says getrandom 0.3+ needs this selection explicitly.
- **Excerpt:**
```toml
# getrandom 0.3+ requires explicitly selecting the wasm browser-crypto backend.
# Scoped to wasm32 so native builds/tests are unaffected. Pairs with the
# getrandom `wasm_js` feature in packages/sudoku-wasm/Cargo.toml.
[target.wasm32-unknown-unknown]
rustflags = ['--cfg', 'getrandom_backend="wasm_js"']
```
- **Shaped for us:** Do not add this file unless a crate in the tree links `getrandom`. The engine, game and wasm crates should link none, because the seed and the clock arrive as arguments. If `bankgen` ever needs it, it is native-only and this file is not needed. If it is needed, create `/.cargo/config.toml` at the repo root, not in `crates/wasm`, so the setting covers the whole workspace.
- **Risks:** rustoku's `rustoku-wasm/Cargo.toml` declares `getrandom = { version = "0.4.2", features = ["wasm_js"] }` and its repo has no such rustflags file, so the two projects disagree on whether the rustflag is needed for 0.4. Not verified which is correct for our versions. Avoiding getrandom entirely makes the question moot.

- **Verified:** WRONG - the excerpt matches `.cargo/config.toml`, but the Risks statement that huangsam/rustoku 'has no such rustflags file' is false. rustoku does have a `.cargo/config.toml`, but it sets only macOS PyO3 linker flags (`-undefined`, `dynamic_lookup`) and no getrandom `wasm_js` backend flag. Its `rustoku-wasm/Cargo.toml` does declare getrandom 0.4.2 with `wasm_js`, as stated.

### P3 - Tsify-derived types with serde and the Difficulty enum
- **Source:** FreakeyPlays/puzzles, `packages/sudoku-wasm/src/lib.rs` (lines 1 to 40 of the file), MIT
- **Kind:** adapt
- **What it does:** Puts `Serialize`, `Deserialize` and `Tsify` on a Rust enum and on output structs in the binding crate, with `#[tsify(into_wasm_abi, from_wasm_abi)]` selecting how each type crosses the boundary. The Rust `serde` renaming controls the JavaScript string values.
- **Excerpt:**
```rust
use serde::{Deserialize, Serialize};
use strum::Display;
use sudoku_core::{
    generate as core_generate, hint as core_hint, solve as core_solve, validate as core_validate,
};
use tsify_next::Tsify;
use wasm_bindgen::prelude::*;

#[derive(Serialize, Deserialize, Tsify, Display, Clone, Copy)]
#[tsify(into_wasm_abi, from_wasm_abi)]
#[serde(rename_all = "lowercase")]
#[strum(serialize_all = "lowercase")]
pub enum Difficulty {
    Easy,
    Medium,
    Hard,
    Extreme,
}

#[derive(Serialize, Tsify)]
#[tsify(into_wasm_abi)]
pub struct GenerateResult {
    pub puzzle: String,
    pub solution: String,
    pub difficulty: Difficulty,
    pub seed: u32,
}

#[derive(Serialize, Tsify)]
#[tsify(into_wasm_abi)]
pub struct ValidateResult {
    pub valid: bool,
    pub solved: bool,
    pub conflicts: Vec<u8>,
}
```
- **Shaped for us:** The Tsify types live in `crates/wasm/src/dto.rs`, not in `game`. Each DTO mirrors a `game` type and converts with `From`. Example names: `GameStateDto`, `CommandDto`, `HintDto`, with `#[derive(Serialize, Deserialize, Tsify)]` and `#[tsify(from_wasm_abi, into_wasm_abi)]` for anything passed in. Use `#[serde(rename_all = "camelCase")]` if the shell should see `nowMs` rather than `now_ms`. Keep `Cell` as `u8` (0 to 80) and `Digit` as `u8` (1 to 9) in the DTO, validated on the way in. The `Vec<u8>` for conflicts is a pattern the shell can use directly.
- **Risks:** Their `Difficulty` enum carries `strum::Display` only for the string form and is not needed here. The `pub struct` fields are all public, so a DTO can hold a wrong value unless it converts through the checked `game` constructor; keep the `From` direction one-way from DTO to `game` through `TryFrom`. The generated `.d.ts` is not in the repo, so the exact TypeScript shape is Not verified.

- **Verified:** confirmed - the excerpt is in order inside `packages/sudoku-wasm/src/lib.rs` lines 1-36 (`Difficulty` at line 13, `GenerateResult` at 22, `ValidateResult` at 31).

### P4 - Exported function shape: Result to a thrown error, and length checks at the edge
- **Source:** FreakeyPlays/puzzles, `packages/sudoku-wasm/src/lib.rs` (the `solve` and `hint` functions), MIT
- **Kind:** adapt
- **What it does:** Each exported function returns `Result<T, JsError>`. An invalid input becomes a `JsError`, which reaches JavaScript as a thrown exception. `hint` returns `Option` inside the `Result`, so "no step" is a value and not an error. The worker catches the exception and posts it back.
- **Excerpt:**
```rust
#[wasm_bindgen]
pub fn solve(board: &str) -> Result<Option<String>, JsError> {
    if board.len() != 81 {
        return Err(JsError::new("Board must be exactly 81 characters"));
    }
    Ok(core_solve(board))
}

#[wasm_bindgen]
pub fn hint(board: &str) -> Result<Option<HintResult>, JsError> {
    if board.len() != 81 {
        return Err(JsError::new("Board must be exactly 81 characters"));
    }
    Ok(core_hint(board).map(|h| HintResult {
        index: h.index,
        value: h.value,
        technique: h.technique,
    }))
}
```
- **Shaped for us:** In `crates/wasm/src/lib.rs`:
```rust
#[wasm_bindgen]
pub fn apply(state: GameStateDto, command: CommandDto) -> Result<GameStateDto, JsError>

#[wasm_bindgen]
pub fn hint(state: GameStateDto) -> Result<Option<HintDto>, JsError>
```
Each body converts the DTOs to `game` types, calls the pure function, and converts back. `apply` returns `Err` only for a command the reducer rejects; a rejected command should normally be a no-op, decided in `game`. `hint` returns `Ok(None)` when no logical placement exists, which the shell words as "something on the board is wrong" (brief open question 1). The shell's TypeScript should read `hint(state): HintDto | undefined`, as their worker-protocol does.
- **Risks:** Passing a board as a 81-character string, as they do, drops the structure a hint needs (candidates, the chain, the cells to highlight). Use DTOs for `apply` and `hint`. The string form is fine for simple helpers, which we do not need.

- **Verified:** confirmed - `solve` (line 61) and `hint` (line 82) in `lib.rs` match the excerpt, including the `Result<_, JsError>` return types and the 81-character length checks.

### P5 - Local error enum converted to a thrown JavaScript error
- **Source:** MathiasLengler/sudoku, `sudoku-wasm/src/error.rs` (the `From<SudokuWasmError> for JsValue` impl and the `Result` alias), MIT
- **Kind:** adapt
- **What it does:** Wraps the library's error type and a JavaScript value in one local enum, then converts it to a `JsValue` at the boundary. Because the enum is local to the binding crate, the Rust orphan rule allows the `From` impl. The alias `Result<T, E = Error>` keeps signatures short.
- **Excerpt:**
```rust
impl From<SudokuWasmError> for JsValue {
    fn from(err: SudokuWasmError) -> Self {
        match err {
            SudokuWasmError::SudokuError(err) => JsError::new(&format!("{err:?}")).into(),
            SudokuWasmError::JsValue(js_value) => js_value,
        }
    }
}

pub type Error = SudokuWasmError;
pub type Result<T, E = Error> = std::result::Result<T, E>;
```
- **Shaped for us:** In `crates/wasm/src/error.rs`, a local `WasmError` enum with variants `Game(game::Error)` and `BadInput(String)`, with `impl From<WasmError> for JsError` or `for JsValue`. Converting `game::Error` into `JsError` directly is blocked by the orphan rule, so the local enum is required. Keep `game::Error` a typed enum (design §3). The shell maps messages to words; if it needs codes, return a `{ code, message }` object instead (Open questions).
- **Risks:** `JsError::new(&format!("{err:?}"))` uses the Debug form, which is not for end users and leaks internal variant names. Use `Display` for the message. No `unwrap` or `expect` in this path (design §7).

- **Verified:** confirmed - `sudoku-wasm/src/error.rs` matches the excerpt (the `From<SudokuWasmError> for JsValue` impl and the `Result` alias).

### P6 - Vite config that loads a wasm-pack web target
- **Source:** huangsam/rustoku, `demo/vite.config.js`, MIT (the build command is in `rustoku-wasm/package.json` and `docs/wasm.md`, same licence)
- **Kind:** copy
- **What it does:** Adds `vite-plugin-wasm` so the `.wasm` import and its loading work under Vite, runs a TypeScript checker as a plugin, and excludes the local wasm package from dependency pre-bundling.
- **Excerpt:**
```js
import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";
import checker from "vite-plugin-checker";

export default defineConfig({
  plugins: [
    wasm(),
    checker({
      typescript: true,
    }),
  ],
  optimizeDeps: {
    exclude: ["rustoku-wasm"],
  },
});
```
- **Shaped for us:** `shell/vite.config.ts`. Keep `wasm()` from `vite-plugin-wasm`. Use `vite-plugin-checker` only if `tsc --noEmit` is not already a gate step (design §7 says strict TypeScript and one gate script). The `optimizeDeps.exclude` entry is for a package name; if we import the generated files by relative path (`../pkg/sudoku_wasm.js`) the exclude is unnecessary. Output into `shell/pkg/`, gitignored, as FreakeyPlays does with `/pkg` in `packages/sudoku-wasm/.gitignore`.
- **Risks:** Rustoku's demo uses `vite` 8 and `vite-plugin-wasm` ^3.6.0. Their repo also declares `vite-plugin-checker`. Whether we need the plugin at all for a `--target web` build with an explicit `init` is Not verified in these repos.

- **Verified:** confirmed - `demo/vite.config.js` is verbatim; `demo/package.json` pins vite ^8.4.0, vite-plugin-wasm ^3.6.0 and vite-plugin-checker ^1.1.0; `rustoku-wasm/package.json` has `"build": "wasm-pack build"` and `docs/wasm.md` line 23 has the `--target web` command.

### P7 - Service worker that waits until told, and precaches the wasm
- **Source:** medmunds/puzzles-web, `src/sw.ts` (the message handler and precache setup) and `vite.config.ts` (the `VitePWA` block with `strategies: "injectManifest"`, `registerType: "prompt"` and `globPatterns`), MIT
- **Kind:** adapt
- **What it does:** The worker calls `skipWaiting` only when the page sends `SKIP_WAITING`, so a new version installs and waits. Workbox precaches a manifest built from globs, which includes the wasm for the puzzles the app ships and no others. A `progressPlugin` reports install progress to clients.
- **Excerpt:**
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
VitePWA({
  injectRegister: null, // registered in main.ts
  // ...
  registerType: "prompt",
  strategies: "injectManifest",
  srcDir: "src",
  filename: "sw.ts",
  injectManifest: {
    globIgnores: ["404.html", "**/unsupported*.{html,css,js}"],
    globPatterns: [
      "**/*.{css,html,js,json,png,svg}",
      `assets/@(${puzzleIds.join("|")})*.wasm`,
    ],
  },
}),
```
- **Shaped for us:** `shell/src/sw.ts` with the same `SKIP_WAITING` handler. The shell calls it when she comes back to the app and a waiting version exists (design D19, §8 "reload into a waiting version before she touches anything"). `shell/vite.config.ts` uses `strategies: "injectManifest"` and `registerType: "prompt"`. The glob for the wasm becomes `assets/sudoku_wasm*.wasm` or the matching path under `pkg/`, and the bank files go in the same list. Keep `injectRegister: null` and register from `shell/src/main.ts` so the registration can be checked by the panel (D25).
- **Risks:** medmunds leaves the worker's `clients.claim` and `controllerchange` handling to the page; the reload logic is in their `main.ts` and was not read in full. Our design requires the update check on becoming visible, which their file does not show (Not verified). Their `registerType: "prompt"` is what design D27 means by "waits to be told"; `vite-plugin-pwa`'s other option, `autoUpdate`, is what MathiasLengler's `generateSW` config uses, and it contradicts D19 (see Conflicts).

- **Verified:** confirmed - `src/sw.ts` lines 17-23 and 74-79 and the `VitePWA` options (`registerType: 'prompt'`, `injectManifest`, the glob list) match in medmunds/puzzles-web; the `progressPlugin` at lines 43-68 is present.

### P8 - Wasm loader that fails loudly on a 404, with an explicit fetch
- **Source:** medmunds/puzzles-web, `src/puzzle/worker.ts` (the `instantiateWasm` option inside `WorkerPuzzle.create`), MIT
- **Kind:** adapt
- **What it does:** Replaces Emscripten's own loader, which in workers falls back to XHR and ignores HTTP errors, with a `fetch` that checks `response.ok` and then calls `WebAssembly.instantiateStreaming`. A non-OK response throws the status and URL instead of an unreadable magic-number error.
- **Excerpt:**
```ts
    const url = new URL(`../assets/puzzles/${puzzleId}.wasm`, import.meta.url).href;
    const module = await createModule({
      // Emscripten's generated wasm loading includes code that (in workers only)
      // falls back to XHR and ignores any HTTP error. That leads to cryptic errors
      // like "expected magic word 00 61 73 6d, found 46 69 6c 65" for 404 responses.
      // Substitute our own wasm loader.
      instantiateWasm: async (
        imports: WebAssembly.Imports,
        successCallback: (instance: WebAssembly.Instance) => void,
      ) => {
        // failureCallback is not currently exposed to instantiateWasm:
        // https://github.com/emscripten-core/emscripten/issues/23038
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(
            `Error ${response.status}: ${response.statusText} loading ${url}`,
          );
        }
        const result = await WebAssembly.instantiateStreaming(response, imports);
        successCallback(result.instance);
      },
    });
```
- **Shaped for us:** Not used as written, because our module is wasm-bindgen output and its `init()` does the fetch itself. Take the same idea: `shell/src/engine/load.ts` builds `const wasmUrl = new URL("../pkg/sudoku_wasm_bg.wasm", import.meta.url).href`, calls `init({ module_or_path: wasmUrl })`, and turns a failed fetch into the plain-HTML recovery screen (design §8 "If the engine fails to load after a bad deploy"). `vercel.json` must serve `.wasm` as `application/wasm` (design §8 "explicit .wasm header"). The reason, that `instantiateStreaming` needs that content type, is general knowledge and not stated in the medmunds files.
- **Risks:** medmunds runs this in a Web Worker. Our design does not put the engine in a worker (see Recommended shape). If we keep the engine on the main thread, the loader is simpler and the iOS worker-suspension problem below does not apply. The `// failureCallback` comment refers to an Emscripten issue, not to wasm-bindgen; the fix does not transfer.

- **Verified:** confirmed - `src/puzzle/worker.ts` has `WorkerPuzzle.create` at line 48, and the `instantiateWasm` excerpt matches in order; the XHR-fallback comment is in the file.

## Recommended shape for our build

**Layout (exact file names).**
```
Cargo.toml                       workspace: members, resolver = "2", [profile.release]
crates/engine/Cargo.toml         no web deps; [lints] workspace = true
crates/game/Cargo.toml          depends on engine, serde (derive) only
crates/wasm/Cargo.toml           the only crate with wasm-bindgen, serde-wasm-bindgen, tsify-next
crates/wasm/src/lib.rs           #[wasm_bindgen] apply, hint, and the start hook
crates/wasm/src/dto.rs           Tsify DTOs and From/TryFrom to game types
crates/wasm/src/error.rs         WasmError enum and From<WasmError> for JsError
crates/bankgen/Cargo.toml        depends on engine only; never shipped
shell/package.json               scripts: wasm, build, gate
shell/vite.config.ts             vite-plugin-wasm
shell/src/engine/load.ts         init and the two typed calls
shell/src/sw.ts                  SKIP_WAITING handler (P7)
shell/public/manifest.webmanifest
shell/public/                    bank files, icons
vercel.json                      .wasm as application/wasm; sw.js not cached
shell/pkg/                       generated by wasm-pack, gitignored
```

**Cargo.toml (root), release profile.** None of the four projects sets one, so these values are our proposal and must be measured with the size budget in the gate:
```toml
[profile.release]
opt-level = "s"
lto = true
codegen-units = 1
panic = "abort"
strip = true
```

**crates/wasm/Cargo.toml.**
```toml
[package]
name = "sudoku-wasm"
version = "0.1.0"
edition = "2024"
publish = false

[lib]
crate-type = ["cdylib", "rlib"]

[dependencies]
engine = { path = "../engine" }
game = { path = "../game" }
wasm-bindgen = "0.2.122"
serde = { version = "1.0.228", features = ["derive"] }
serde-wasm-bindgen = "0.6.5"
tsify-next = { version = "0.5.6", features = ["js"] }

[lints]
workspace = true
```

**Signatures, in Rust (crates/wasm/src/lib.rs).**
```rust
use wasm_bindgen::prelude::*;

#[wasm_bindgen(start)]
fn start() {
    console_error_panic_hook::set_once();
}

#[wasm_bindgen]
pub fn apply(state: GameStateDto, command: CommandDto) -> Result<GameStateDto, JsError>;

#[wasm_bindgen]
pub fn hint(state: GameStateDto) -> Result<Option<HintDto>, JsError>;
```
`console_error_panic_hook` is a dependency of `sudoku-wasm` (version 0.1.7, the pin both rustoku and MathiasLengler use). Make it unconditional, not behind an off-by-default feature as rustoku does. The `start` attribute runs when the module instantiates, which is what rustoku's binding does; the shell still calls `init` explicitly.

**The pure functions in `game`, which the binding calls.** `pub fn apply(state: State, command: Command) -> State` where `Command` carries `now_ms: u64`, and `pub fn hint(state: &State) -> Option<Hint>`. Neither touches the clock, storage or randomness. `hint` returns the next placement and its justifying chain (design D14).

**Command lines, run from the repo root.**
```sh
# build the wasm into the shell; out-dir is relative to the crate, as in rustoku's docs
cd crates/wasm && wasm-pack build --target web --out-dir ../../shell/pkg --out-name sudoku_wasm --release
```
Output files are then `shell/pkg/sudoku_wasm.js`, `shell/pkg/sudoku_wasm_bg.wasm` and `shell/pkg/sudoku_wasm.d.ts`. The naming pattern is from FreakeyPlays, which declares `pkg/index_bg.wasm` with `--out-name index`; the `sudoku_wasm_bg.wasm` name follows from the same rule and is not separately seen in a repo.

**shell/package.json scripts.**
```json
{
  "scripts": {
    "wasm": "cd ../crates/wasm && wasm-pack build --target web --out-dir ../../shell/pkg --out-name sudoku_wasm --release",
    "dev": "vite",
    "build": "npm run wasm && tsc --noEmit && vite build",
    "gate": "pwsh ../tools/gates.ps1"
  }
}
```
`wasm-pack` is installed either globally or as a root devDependency. FreakeyPlays pins `wasm-pack` ^0.15.0 in the root `package.json`, which is the version this shape assumes. Run `wasm` before `build` on the owner's machine or in CI, then deploy `shell/dist` to Vercel (D20).

**shell/src/engine/load.ts.**
```ts
import init, { apply, hint } from "../../pkg/sudoku_wasm.js";

const wasmUrl = new URL("../../pkg/sudoku_wasm_bg.wasm", import.meta.url).href;

export const ready = init({ module_or_path: wasmUrl });
export { apply, hint };
```
The shell `await ready` before the first `apply`. The saved game paints from the stored snapshot before `ready` resolves, as design §3 requires. `init({ module_or_path })` is the form FreakeyPlays uses in its worker; rustoku calls `init()` with no argument and the default path resolves through its Vite plugin. Pick one and test it on the iPhone (Open questions).

**Thread decision.** Run `apply` and `hint` on the main thread. Both are short pure calls, and every iOS workaround in this area exists because a worker is suspended. medmunds needed a heartbeat for it (P8 note, and the Conflicts section).

**Serialisation.** `apply` takes the whole `GameStateDto` by value and returns a new one. The undo stack is capped (design §8), so the copy is small. Use plain structs, not maps: serde-wasm-bindgen turns maps into JavaScript `Map` objects by default, and MathiasLengler's `export_value` switches to `Serializer::json_compatible()` to avoid that. Use that serializer if a map ever crosses the boundary.

**Errors.** `apply` and `hint` return `Err(JsError)` for a rejected command or a malformed DTO; the shell catches the exception around `apply` and shows a plain message. Expected game events (a wrong digit with mistakes on) are state, not errors, and are decided in `game`.

**Gate hooks (design §7).** The `wasm` crate gets `[lints] workspace = true` and is checked like the others. The gate checks: the release `.wasm` size against the budget; that `cargo tree -p engine -e normal` and `cargo tree -p game -e normal` contain none of `wasm-bindgen`, `tsify-next`, `serde-wasm-bindgen`, `js-sys`, `web-sys`; and that `shell/pkg/` is newer than `crates/`.

**Headers.** No COOP or COEP is needed, because nothing uses threads. MathiasLengler's `sudoku-web/vite.config.ts` sets `Cross-Origin-Embedder-Policy` and `Cross-Origin-Opener-Policy` on its dev server; the file does not say why, and `wasm-bindgen-rayon` is the likely reason (inference, not stated). If we add a Content-Security-Policy later, it needs `'wasm-unsafe-eval'` for `instantiateStreaming` in Chromium (medmunds `vite.config.ts`); iOS Safari is the target, but the rule is still worth carrying.

## Conflicts with design.md

1. **§3, the dependency rule, against D27 and P1/P3.** `tsify-next` and `serde-wasm-bindgen` both depend on `wasm-bindgen`, which is a web crate. If `game` or `engine` derives `Tsify`, or uses `serde-wasm-bindgen`, the rule in §3 ("neither `engine` nor `game` may have a web or browser crate in its dependency tree") is broken. Decision needed: the Tsify types are DTOs in `crates/wasm/src/dto.rs`, with `From` conversions. That duplicates the shape but keeps the gate true. The `game` crate derives only `serde`.
2. **§7 `[workspace.lints]` and "unsafe is forbidden in engine, game and bankgen".** The design puts the lint levels in `[workspace.lints]`, which applies to every crate that opts in, including `wasm`. If `unsafe_code = "forbid"` goes there, the wasm crate inherits it. None of the four projects sets `forbid` in its binding crate (see Not verified). Decision needed: `unsafe_code` goes in each of `engine`, `game` and `bankgen`'s own `[lints.rust]` table, and the workspace table leaves it out. Whether Cargo permits that combined with `[lints] workspace = true` is Not verified.
3. **D19 and D27, "waits to be told".** D27 names `vite-plugin-pwa` "in the mode where a new version waits to be told". That mode is `registerType: "prompt"` (medmunds). MathiasLengler's `vite.config.ts` uses `registerType: "autoUpdate"`, which the design rules out. The implementation should follow P7, with `strategies: "injectManifest"` so the `SKIP_WAITING` handler exists.
4. **D9 ("no workaround that depends on one iOS version") and the worker.** medmunds' `ios-worker-heartbeat.ts` exists because Safari on iOS 26.4.2 suspends a worker after a few seconds and delays the next message by close to a second. It is an iOS-version workaround. Design D9 forbids that kind of workaround, and the design does not put the engine in a worker. Recommendation: keep it that way, and record in D9 or §3 that the engine runs on the main thread so no heartbeat is needed. medmunds' file is cited here as the reason, not as code to copy.
5. **§6 "Touch" priority, against any worker.** A worker adds a message hop to every command. Three of the four projects put wasm in a worker (FreakeyPlays, medmunds, and MathiasLengler, whose `init.ts` also starts a rayon thread pool). None of that is needed for a pure `apply` of a few hundred microseconds. This is not a contradiction of a numbered decision; it is a choice the design leaves implicit and should state.
6. **§7 "Errors are typed enums" against rustoku.** rustoku's wasm returns `null` or an empty string on failure and documents that as intended ("No exceptions are thrown"). That is the opposite of our rule. Do not adopt it. P4 and P5 follow our rule.
7. **§7 test "Console output is banned through `disallowed_methods`".** `console_error_panic_hook` writes panics to `console.error`. It is a crate, not a print macro, so the ban does not catch it, and it is wanted. Record the exception in §7 so the gate does not fight it.

## Open questions

1. **Does `game` need the `Tsify` types for `u64`?** `now_ms: u64` crosses as a JavaScript number or a `bigint` depending on the serializer and on how tsify maps `u64`. Neither is shown in these repos. Measure it on a scratch crate before fixing the DTO. If it maps to `bigint`, use `f64` milliseconds in the DTO, which is exact for times below 2^53.
2. **Does `init({ module_or_path })` need the URL from `new URL(..., import.meta.url)`, and does Vite emit the `.wasm` without `vite-plugin-wasm`?** FreakeyPlays and rustoku differ; test in the shell.
3. **Error codes.** Should the shell branch on error codes? If yes, `apply` should throw `{ code, message }`, not a bare `JsError`.
4. **Size.** Which `wasm-opt` flags does `wasm-pack` use by default at `--release`, and does `opt-level = "s"` beat `"z"` for our crate? None of the four projects records a measurement, so the budget in the gate is the first measurement.
5. **Engine on a worker or not.** The recommendation is the main thread. Confirm by measuring one `apply` call on the iPhone during the Stage 0 spike (design §9).
6. **`init` location.** Should `load.ts` run `init` before the first paint, or after the skeleton paints? Design §6 says the skeleton paints first; confirm the order with the spike.

## Not verified

- **FreakeyPlays `sudoku-core` is a stub.** `packages/sudoku-core/src/lib.rs` (2,603 bytes) returns `valid: true` from `validate`, `None` from `hint`, ignores the `_seed` argument, and always returns `seed: 0` from `generate`. Its only working logic is `solve`, which calls `rustoku-lib`. So FreakeyPlays shows the binding shape, not a working engine. Its `generate` also calls `unwrap`, which our rules forbid; do not copy that function.
- **Generated TypeScript from tsify.** The `.d.ts` that `tsify-next` emits is not in any repo we read. Our TypeScript shapes above are the intent; the exact output is Not verified.
- **Whether `unsafe` appears in wasm-bindgen's macro output.** None of the four binding crates declares `forbid(unsafe_code)`, and none sets any lint on the binding crate (FreakeyPlays `sudoku-wasm/src/lib.rs`, rustoku `rustoku-wasm/src/lib.rs`, MathiasLengler `sudoku-wasm/src/lib.rs`). MathiasLengler's `sudoku-rs/src/lib.rs` sets `warn` on `multiple_unsafe_ops_per_block` and `undocumented_unsafe_blocks` in the core crate, not the binding. Whether a `forbid` on the wasm crate would fail is untested. Design §10 already lists it as unknown; a scratch crate with `#![forbid(unsafe_code)]` and `wasm-pack build` settles it.
- **`[lints] workspace = true` with a per-crate `unsafe_code` override.** Cargo's behaviour when a crate sets `workspace = true` and also a `[lints.rust]` table was not checked.
- **Release profile and wasm-opt.** Searched the root `Cargo.toml` of rustoku (no `[profile` match) and of MathiasLengler (`[profile.dev]` and `release-debug-full` only; no `opt-level`, `lto`, `codegen-units`, `panic` or `strip` in release). FreakeyPlays has no root `Cargo.toml` in the tree. No project sets `[package.metadata.wasm-pack]` size options except MathiasLengler's `dwarf-debug-info` for dev.
- **Size.** rustoku's README says "< 250 KB uncompressed" for its wasm (`rustoku-wasm/README.md`); this is a claim, not a measurement we could check. FreakeyPlays, MathiasLengler and medmunds state no number in the files read. medmunds has `rollup-plugin-visualizer` and a `dist-stats.html` output in `vite.config.ts`, and `maximumFileSizeToCacheInBytes` of 20 MiB in MathiasLengler's `vite.config.ts`; neither is a budget.
- **The `@repo/sudoku-wasm` import name.** FreakeyPlays' worker imports `@repo/sudoku-wasm`, while `packages/sudoku-wasm/package.json` names the package `sudoku-wasm`. The alias is probably a tsconfig path or a workspace rename; not opened.
- **How FreakeyPlays' Angular app gets `wasmUrl`.** The worker's `init` message carries `msg.wasmUrl`, but the main-thread code that sends it was not located in the files listed.
- **MathiasLengler's `@wasm-tool/wasm-pack-plugin`.** It is in `sudoku-web/package.json` devDependencies; `sudoku-web/vite.config.ts` does not import it, so it may be unused. Not confirmed.
- **medmunds' reload-on-update logic.** `src/main.ts` was grepped, not read in full. The grep found no service-worker registration or `SKIP_WAITING` call there, and the comment in `vite.config.ts` says registration happens in `main.ts`, so the page side was not located. The `SKIP_WAITING` handler is verified in `src/sw.ts`.
- **MathiasLengler `init.ts` threads.** `wasm-bindgen-rayon` runs only in the worker, with `navigator.hardwareConcurrency` capped at 4. We use no threads.
- **Issues.** No GitHub issues were searched; the `gh issue list` step was not needed for the findings above.
- **Crate versions.** Pins are copied from the projects' `Cargo.toml` files at the commits above. None was checked against crates.io from here.

## Verification

- Checked: licences (FreakeyPlays, rustoku, MathiasLengler and medmunds are all MIT); every commit SHA exists; FreakeyPlays has no root Cargo.toml, as stated.
- Checked: every verbatim excerpt line by line and in order against the fetched source. The P7 excerpt elides with '// ...' and is faithful.
- Checked facts: FreakeyPlays sudoku-core is a stub (2603 bytes; validate returns valid true; hint returns None; generate ignores the seed and returns seed 0; generate uses unwrap); rustoku README '< 250 KB' claim; FreakeyPlays root package.json pins wasm-pack ^0.15.0; its binding package uses --out-name index and gitignores /pkg; rustoku's console_error_panic_hook is an optional feature; MathiasLengler export_value uses Serializer::json_compatible (in sudoku-wasm/src/typescript.rs line 46-47, which the file does not cite); MathiasLengler init.ts caps threads at 4; the Mathias vite.config COOP/COEP headers, autoUpdate registerType, and 20 MiB maximumFileSizeToCacheInBytes; puzzles-web dist-stats.html.
- Corrected: the P2 Risks statement about rustoku (see the part note). No excerpt was replaced.
- Wrong-ish in Not verified: MathiasLengler's root Cargo.toml has [profile.debug-full] and [profile.dev.package] entries as well as [profile.dev] and [profile.release-debug-full]. The conclusion that no release profile sets opt-level, lto, codegen-units, panic or strip still holds.
- Could not check: the '@repo/sudoku-wasm' import alias in FreakeyPlays (code search returned nothing), the msg.wasmUrl sender, the sudoku-rs lint claims (sudoku-rs/src/lib.rs not fetched), the tsify and wasm-bindgen pins against crates.io, and the reason for the COOP/COEP headers (the doc already marks it as inference).
