//! The two calls of the boundary, as JSON strings in and out (design.md §3).
//! They live here, not in the `wasm` crate, so they are tested natively; the
//! binding only forwards to them.

use std::fmt;

use crate::command::Command;
use crate::puzzle::NewGameError;
use crate::reducer::apply;
use crate::save::load;
use crate::state::State;

/// Malformed input to `apply_json`. This is a bug in the shell, never
/// something that happens in play.
#[derive(Debug)]
pub enum BoundaryError {
    State(serde_json::Error),
    Command(serde_json::Error),
    /// The command reads, but no game can be played on its puzzle.
    NewGame(NewGameError),
    Output(serde_json::Error),
}

impl fmt::Display for BoundaryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::State(error) => write!(f, "the state is not valid: {error}"),
            Self::Command(error) => write!(f, "the command is not valid: {error}"),
            Self::NewGame(error) => write!(f, "the new game was refused: {error}"),
            Self::Output(error) => write!(f, "the result could not be written: {error}"),
        }
    }
}

impl std::error::Error for BoundaryError {}

/// The new state as JSON, exactly as the shell writes it to storage.
pub fn apply_json(state: &str, command: &str) -> Result<String, BoundaryError> {
    let state: State = serde_json::from_str(state).map_err(BoundaryError::State)?;
    let command: Command = serde_json::from_str(command).map_err(BoundaryError::Command)?;
    let next = apply(&state, &command).map_err(BoundaryError::NewGame)?;
    serde_json::to_string(&next).map_err(BoundaryError::Output)
}

/// `{ state, migratedFrom, problem }` as JSON, from the raw stored string.
pub fn load_json(saved: Option<&str>) -> Result<String, BoundaryError> {
    serde_json::to_string(&load(saved)).map_err(BoundaryError::Output)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SOLUTION: &str =
        "921453678378296145564781392245369817617528439839147256453672981792814563186935724";

    fn new_game(solution: &str) -> String {
        let givens =
            "000050000000206000064000390045000810000020000000107000053000980090804060100030004";
        format!(
            r#"{{"nowMs":1,"action":{{"type":"newGame","level":"master","puzzleId":"p",
            "givens":"{givens}","solution":"{solution}","mistakesOn":true,"repeatsShown":false,"hintsOn":true}}}}"#
        )
    }

    #[test]
    fn a_first_load_then_a_command_round_trips_as_text() {
        let loaded = load_json(None).unwrap();
        let state =
            serde_json::from_str::<serde_json::Value>(&loaded).unwrap()["state"].to_string();
        let started = apply_json(&state, &new_game(SOLUTION)).unwrap();
        let command = r#"{"nowMs":5,"action":{"type":"selectCell","cell":40}}"#;
        let next = apply_json(&started, command).unwrap();
        assert!(next.contains(r#""selected":40"#));
        assert_eq!(load(Some(&next)).state, serde_json::from_str(&next).unwrap());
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

    #[test]
    fn a_puzzle_that_cannot_be_played_is_an_error_with_words() {
        let state = serde_json::to_string(&State::blank()).unwrap();
        let error = apply_json(&state, &new_game(&"0".repeat(81))).unwrap_err();
        assert!(matches!(error, BoundaryError::NewGame(NewGameError::SolutionNotValid)));
        assert!(error.to_string().contains("not a complete valid grid"));
    }
}
