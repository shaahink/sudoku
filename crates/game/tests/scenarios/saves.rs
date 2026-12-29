//! What `load` makes of a stored string (design.md §8, "Saving").

use crate::support::{CHECKED, REPEATS, Script, UNCHECKED, cell, empties, givens, notes, solution};
use engine::Technique;
use game::{Hint, LoadProblem, Phase, State, load};
use serde_json::{Value, json};

/// Captured from the first build of the reducer, before any release, with a hint
/// added by hand because no command gave one yet. Once released it is never
/// edited: a new format adds a file and a migration.
const VERSION_1: &str = include_str!("../fixtures/saves/game.v1.json");

#[test]
fn the_version_1_save_still_loads() {
    let loaded = load(Some(VERSION_1));
    assert_eq!((loaded.problem, loaded.migrated_from), (None, None));
    let state = &loaded.state;
    assert_eq!((state.phase, state.level.as_str()), (Phase::Playing, "master"));
    assert_eq!(state.puzzle_id, "00011fedd787");
    assert_eq!((state.givens, state.solution), (givens(), solution()));
    assert_eq!((state.mistakes_on, state.hints_on, state.notes_mode), (true, true, true));
    assert_eq!((state.mistakes, state.hints_used), (1, 1));
    assert_eq!((state.elapsed_ms, state.last_ms), (61_500, Some(1_767_225_661_500)));
    assert_eq!(state.selected, Some(cell(2)));
    let Some(Hint::Chain { steps }) = &state.hint else { panic!("expected a chain") };
    assert_eq!(steps[0].technique, Technique::HiddenSingle);

    let script = Script { state: loaded.state, now_ms: 0 };
    assert_eq!((script.answer_at(0), script.answer_at(2)), (Some(9), Some(5)));
    assert_eq!(script.notes_at(1), notes(&[2, 7]));
    // The last two steps were the wrong 5 and the 9, which cleaned up cell 1.
    assert_eq!(script.undo().undo().notes_at(1), notes(&[2, 7, 9]));
}

#[test]
fn loading_and_saving_the_version_1_save_only_adds_the_newer_field() {
    let state = load(Some(VERSION_1)).state;
    let on = r#""mistakesOn":true,"#;
    let expected = VERSION_1.trim_end().replace(on, &format!(r#"{on}"repeatsShown":false,"#));
    assert_eq!(serde_json::to_string(&state).unwrap(), expected);
}

fn saved(script: &Script) -> Value {
    serde_json::to_value(&script.state).unwrap()
}

/// The problem named after one edit to a good save of a game in play.
fn problem_after(edit: impl Fn(&mut Value)) -> Option<LoadProblem> {
    let mut save = saved(&Script::in_phase(Phase::Playing).answer(5));
    assert_eq!(load(Some(&save.to_string())).problem, None);
    edit(&mut save);
    let loaded = load(Some(&save.to_string()));
    if loaded.problem.is_some() {
        assert_eq!((loaded.state, loaded.migrated_from), (State::blank(), None));
    }
    loaded.problem
}

#[test]
fn a_save_that_does_not_parse_is_unreadable() {
    let good = saved(&Script::in_phase(Phase::Playing)).to_string();
    for text in ["", "null", "[]", "not json", r#"{"v":"one"}"#, &good[..good.len() - 1]] {
        assert_eq!(load(Some(text)).problem, Some(LoadProblem::Unreadable), "{text}");
    }
}

#[test]
fn a_value_out_of_its_range_is_unreadable() {
    let edits: [(&str, Value); 8] = [
        ("selected", json!(81)),
        ("answers", json!("1".repeat(80))),
        ("answers", json!("x".repeat(81))),
        ("notes", json!([0, 0, 0])),
        ("notes", json!(vec![512; 81])),
        ("phase", json!("resting")),
        ("mistakes", json!(-1)),
        ("elapsedMs", json!(-1)),
    ];
    for (field, value) in edits {
        let problem = problem_after(|save| save[field] = value.clone());
        assert_eq!(problem, Some(LoadProblem::Unreadable), "{field} = {value}");
    }
    let missing = problem_after(|save| drop(save.as_object_mut().unwrap().remove("undo")));
    assert_eq!(missing, Some(LoadProblem::Unreadable));
}

#[test]
fn a_save_from_a_newer_version_is_named_even_when_the_rest_is_strange() {
    assert_eq!(problem_after(|save| save["v"] = json!(2)), Some(LoadProblem::NewerVersion));
    assert_eq!(load(Some(r#"{"v":7,"board":[]}"#)).problem, Some(LoadProblem::NewerVersion));
}

/// The text of the fixture's grid with one character replaced.
fn with_char(grid: &Value, at: usize, digit: &str) -> Value {
    let mut text = grid.as_str().unwrap().to_owned();
    text.replace_range(at..=at, digit);
    json!(text)
}

/// Each edit breaks one rule and no other. Cell 0 holds the answer 9, cell 1
/// the wrong answer 5, cell 4 the given 5.
#[test]
fn a_save_that_contradicts_itself_is_inconsistent() {
    type Edit = fn(&mut Value);
    let edits: [(&str, Edit); 16] = [
        ("a given is not the solution's", |s| s["givens"] = with_char(&s["givens"], 4, "6")),
        ("the solution has a hole", |s| s["solution"] = with_char(&s["solution"], 0, "0")),
        ("an answer on a given", |s| s["answers"] = with_char(&s["answers"], 4, "5")),
        ("notes on a given", |s| s["notes"][4] = json!(1)),
        ("an answer and notes in one cell", |s| s["notes"][0] = json!(1)),
        ("the third mistake, still in play", |s| s["mistakes"] = json!(3)),
        ("a fourth mistake", |s| {
            s["mistakes"] = json!(4);
            s["phase"] = json!("lost");
            s["lastMs"] = Value::Null;
        }),
        ("mistakes counted with mistakes off", |s| s["mistakesOn"] = json!(false)),
        ("repeats shown with mistakes on", |s| s["repeatsShown"] = json!(true)),
        ("a fourth hint", |s| s["hintsUsed"] = json!(4)),
        ("a hint with hints off", |s| {
            s["hintsOn"] = json!(false);
            s["hint"] = json!({"kind": "stuck"});
        }),
        ("won with cells empty", |s| {
            s["phase"] = json!("won");
            s["lastMs"] = Value::Null;
        }),
        ("lost with one mistake", |s| {
            s["phase"] = json!("lost");
            s["lastMs"] = Value::Null;
        }),
        ("paused with the clock running", |s| s["phase"] = json!("paused")),
        ("no game, but a board", |s| s["phase"] = json!("none")),
        ("an undo step on a given", |s| s["undo"][0]["changes"][0]["cell"] = json!(4)),
    ];
    for (name, edit) in edits {
        // The step on the given has to write something for there to be a fault.
        let problem = problem_after(|save| {
            save["undo"][0]["changes"][0]["notes"] = json!(2);
            edit(save);
        });
        assert_eq!(problem, Some(LoadProblem::Inconsistent), "{name}");
    }
}

#[test]
fn more_undo_steps_than_the_limit_are_inconsistent() {
    let problem = problem_after(|save| {
        let step = save["undo"][0].clone();
        save["undo"] = json!(vec![step; 201]);
    });
    assert_eq!(problem, Some(LoadProblem::Inconsistent));
}

#[test]
fn a_solved_board_still_in_play_is_inconsistent() {
    let mut save = saved(&Script::new_game(UNCHECKED).solve(&empties()));
    assert_eq!(load(Some(&save.to_string())).problem, None);
    save["phase"] = json!("playing");
    assert_eq!(load(Some(&save.to_string())).problem, Some(LoadProblem::Inconsistent));
}

#[test]
fn a_finished_game_with_the_clock_running_is_inconsistent() {
    for phase in [Phase::Won, Phase::Lost] {
        let mut save = saved(&Script::in_phase(phase));
        save["lastMs"] = json!(5);
        assert_eq!(load(Some(&save.to_string())).problem, Some(LoadProblem::Inconsistent));
    }
}

#[test]
fn a_save_in_each_phase_comes_back_as_it_was() {
    for phase in [Phase::None, Phase::Playing, Phase::Paused, Phase::Won, Phase::Lost] {
        let state = Script::in_phase(phase).state;
        assert_eq!(load(Some(&serde_json::to_string(&state).unwrap())).state, state);
    }
    let repeats = Script::new_game(REPEATS).select(0).answer(5).state;
    assert_eq!(load(Some(&serde_json::to_string(&repeats).unwrap())).state, repeats);
    let suspended = Script::new_game(CHECKED).send(game::Action::Suspend).state;
    assert_eq!(load(Some(&serde_json::to_string(&suspended).unwrap())).state, suspended);
}
