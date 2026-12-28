//! The saved-game format belongs to this crate (D18). The state JSON is the
//! save, and it carries its own version in `v`.
//!
//! SKELETON. It reads the current format and names what it cannot read.
//! Migrations between versions and the consistency check of design.md §8
//! (givens agree with the solution, every value in range) are not built yet.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::state::{FORMAT, State};

/// What `load` hands the shell.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Loaded {
    pub state: State,
    /// The older format this save was migrated from, when it was.
    pub migrated_from: Option<u32>,
    /// Why the save was not used. `state` is then "no game yet".
    pub problem: Option<LoadProblem>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum LoadProblem {
    /// It does not parse. The shell moves it aside and she starts clean.
    Unreadable,
    /// It parses but contradicts itself. Treated like `Unreadable`.
    Inconsistent,
    /// Written by a newer build. The shell leaves it untouched and says the
    /// app needs updating.
    NewerVersion,
}

/// Reads the raw stored string, or nothing on a first run.
pub fn load(saved: Option<&str>) -> Loaded {
    let Some(text) = saved else { return fresh(None) };
    match version_of(text) {
        None => fresh(Some(LoadProblem::Unreadable)),
        Some(version) if version > FORMAT => fresh(Some(LoadProblem::NewerVersion)),
        Some(_) => match serde_json::from_str::<State>(text) {
            Ok(state) => Loaded { state, migrated_from: None, problem: None },
            Err(_) => fresh(Some(LoadProblem::Unreadable)),
        },
    }
}

fn fresh(problem: Option<LoadProblem>) -> Loaded {
    Loaded { state: State::blank(), migrated_from: None, problem }
}

/// The `v` field alone, so a save from a newer build is recognised even when
/// the rest of it no longer fits this build's `State`.
fn version_of(text: &str) -> Option<u32> {
    #[derive(Deserialize)]
    struct Versioned {
        v: u32,
    }
    serde_json::from_str::<Versioned>(text).ok().map(|versioned| versioned.v)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_first_run_starts_blank_with_no_problem() {
        assert_eq!(load(None), fresh(None));
    }

    #[test]
    fn a_current_save_comes_back_as_it_was() {
        let state = State { mistakes: 2, ..State::blank() };
        let text = serde_json::to_string(&state).unwrap();
        assert_eq!(load(Some(&text)), Loaded { state, migrated_from: None, problem: None });
    }

    #[test]
    fn rubbish_is_unreadable() {
        assert_eq!(load(Some("not json")).problem, Some(LoadProblem::Unreadable));
        assert_eq!(load(Some(r#"{"v":1}"#)).problem, Some(LoadProblem::Unreadable));
    }

    #[test]
    fn a_save_from_a_newer_build_is_named_and_not_read() {
        let loaded = load(Some(r#"{"v":99,"shape":"unknown"}"#));
        assert_eq!(loaded.problem, Some(LoadProblem::NewerVersion));
        assert_eq!(loaded.state, State::blank());
    }
}
