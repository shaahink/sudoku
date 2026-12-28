//! The saved-game format belongs to this crate (D18). The state JSON is the
//! save, and it carries its own version in `v`.
//!
//! Nothing here writes. A save this build cannot use is reported, and what
//! happens to the stored text is the shell's to decide.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use ts_rs::TS;

use crate::consistency::is_consistent;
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
    match saved {
        None => fresh(None),
        Some(text) => read(text, migrate).unwrap_or_else(|problem| fresh(Some(problem))),
    }
}

/// Brings a save written as version `from` up to the current one, a version at
/// a time, or gives nothing for a version no build ever wrote. When version 2
/// exists its arm goes above the last: `1 => migrate(2, v1_to_v2(save)?)`.
fn migrate(from: u32, save: Value) -> Option<Value> {
    match from {
        FORMAT => Some(save),
        _ => None,
    }
}

/// `migrate` is passed in so the route an old save takes is tested before
/// there is an old version.
fn read(text: &str, migrate: fn(u32, Value) -> Option<Value>) -> Result<Loaded, LoadProblem> {
    let version = version_of(text).ok_or(LoadProblem::Unreadable)?;
    if version > FORMAT {
        return Err(LoadProblem::NewerVersion);
    }
    let save = serde_json::from_str(text).map_err(|_| LoadProblem::Unreadable)?;
    let current = migrate(version, save).ok_or(LoadProblem::Unreadable)?;
    let state: State = serde_json::from_value(current).map_err(|_| LoadProblem::Unreadable)?;
    if !is_consistent(&state) {
        return Err(LoadProblem::Inconsistent);
    }
    let migrated_from = (version < FORMAT).then_some(version);
    Ok(Loaded { state, migrated_from, problem: None })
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
        let state = State::blank();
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

    /// A made-up version 0 that called the clock `playedMs`.
    fn from_made_up_zero(from: u32, mut save: Value) -> Option<Value> {
        if from != 0 {
            return migrate(from, save);
        }
        let fields = save.as_object_mut()?;
        let played = fields.remove("playedMs")?;
        fields.insert("elapsedMs".to_owned(), played);
        fields.insert("v".to_owned(), 1.into());
        migrate(1, save)
    }

    fn version_zero() -> String {
        let text = serde_json::to_string(&State::blank()).unwrap();
        text.replace(r#""v":1"#, r#""v":0"#).replace("elapsedMs", "playedMs")
    }

    #[test]
    fn an_older_save_is_migrated_and_says_which_version_it_was() {
        let loaded = read(&version_zero(), from_made_up_zero).unwrap();
        assert_eq!(loaded, Loaded { state: State::blank(), migrated_from: Some(0), problem: None });
    }

    #[test]
    fn a_migrated_save_is_checked_like_any_other() {
        let text = version_zero().replace(r#""playedMs":0"#, r#""playedMs":9"#);
        assert_eq!(read(&text, from_made_up_zero), Err(LoadProblem::Inconsistent));
    }

    #[test]
    fn a_migration_that_forgets_to_raise_the_version_is_caught() {
        let text = include_str!("../tests/fixtures/saves/game.v1.json");
        assert_eq!(load(Some(text)).problem, None);
        let old = text.replacen(r#""v":1"#, r#""v":0"#, 1);
        assert_eq!(read(&old, |_, save| Some(save)), Err(LoadProblem::Inconsistent));
    }

    #[test]
    fn a_version_no_build_wrote_is_unreadable() {
        assert_eq!(load(Some(&version_zero())), fresh(Some(LoadProblem::Unreadable)));
    }
}
