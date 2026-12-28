//! The two calls of the boundary, as JSON strings in and out (design.md §3).
//! They live here, not in the `wasm` crate, so they are tested natively; the
//! binding only forwards to them.

use std::fmt;

use crate::command::Command;
use crate::reducer::apply;
use crate::save::load;
use crate::state::State;

/// Malformed input to `apply_json`. This is a bug in the shell, never
/// something that happens in play.
#[derive(Debug)]
pub enum BoundaryError {
    State(serde_json::Error),
    Command(serde_json::Error),
    Output(serde_json::Error),
}

impl fmt::Display for BoundaryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::State(error) => write!(f, "the state is not valid: {error}"),
            Self::Command(error) => write!(f, "the command is not valid: {error}"),
            Self::Output(error) => write!(f, "the result could not be written: {error}"),
        }
    }
}

impl std::error::Error for BoundaryError {}

/// The new state as JSON, exactly as the shell writes it to storage.
pub fn apply_json(state: &str, command: &str) -> Result<String, BoundaryError> {
    let state: State = serde_json::from_str(state).map_err(BoundaryError::State)?;
    let command: Command = serde_json::from_str(command).map_err(BoundaryError::Command)?;
    serde_json::to_string(&apply(&state, &command)).map_err(BoundaryError::Output)
}

/// `{ state, migratedFrom, problem }` as JSON, from the raw stored string.
pub fn load_json(saved: Option<&str>) -> Result<String, BoundaryError> {
    serde_json::to_string(&load(saved)).map_err(BoundaryError::Output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_first_load_then_a_command_round_trips_as_text() {
        let loaded = load_json(None).unwrap();
        let state =
            serde_json::from_str::<serde_json::Value>(&loaded).unwrap()["state"].to_string();
        let command = r#"{"nowMs":5,"action":{"type":"selectCell","cell":40}}"#;
        let next = apply_json(&state, command).unwrap();
        assert!(next.contains(r#""selected":40"#));
    }

    #[test]
    fn names_which_input_was_malformed() {
        let state = serde_json::to_string(&State::blank()).unwrap();
        let wake = r#"{"nowMs":1,"action":{"type":"wake"}}"#;
        assert!(matches!(apply_json("{", wake), Err(BoundaryError::State(_))));
        assert!(matches!(apply_json(&state, "{"), Err(BoundaryError::Command(_))));
        let out_of_range = r#"{"nowMs":1,"action":{"type":"selectCell","cell":81}}"#;
        assert!(matches!(apply_json(&state, out_of_range), Err(BoundaryError::Command(_))));
    }
}
