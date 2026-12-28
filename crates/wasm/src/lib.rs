//! The binding: two exported functions and nothing else (design.md §3). This
//! is the only crate that depends on `wasm-bindgen`. The work is in
//! `game::apply_json` and `game::load_json`, where it is tested natively.
//!
//! There is no panic hook and no console output: a trap surfaces as an
//! exception, which the shell catches.

use wasm_bindgen::prelude::*;

/// The new state as JSON. Throws only on malformed input, which is a bug in
/// the shell; things that happen in play are state.
#[wasm_bindgen]
pub fn apply(state: &str, command: &str) -> Result<String, JsError> {
    game::apply_json(state, command).map_err(|error| JsError::new(&error.to_string()))
}

/// `{ state, migratedFrom, problem }` as JSON, from the raw stored string or
/// nothing on a first run.
#[wasm_bindgen]
pub fn load(saved: Option<String>) -> Result<String, JsError> {
    game::load_json(saved.as_deref()).map_err(|error| JsError::new(&error.to_string()))
}
