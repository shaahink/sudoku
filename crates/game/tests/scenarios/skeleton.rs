//! What the skeleton reducer does. The rules of design.md §5 get their own
//! scenario files beside this one as they are built.

use crate::support::{Modes, Script, cell, digit, givens, right, solution};
use engine::Candidates;
use game::{Phase, State};

#[test]
fn a_new_game_starts_playing_with_the_clock_running() {
    let state = Script::new_game(Modes { mistakes_on: true, hints_on: false }).state;
    assert_eq!(state.phase, Phase::Playing);
    assert_eq!((state.givens, state.solution), (givens(), solution()));
    assert!(state.mistakes_on && !state.hints_on);
    assert_eq!((state.elapsed_ms, state.last_ms), (0, Some(1000)));
}

#[test]
fn an_answer_goes_into_the_selected_cell() {
    let state = Script::new_game(Modes::default()).select(0).answer(right(0)).state;
    assert_eq!(state.selected, Some(cell(0)));
    assert_eq!(state.answers.get(cell(0)), Some(digit(right(0))));
}

#[test]
fn a_given_never_changes() {
    let state = Script::new_game(Modes::default()).select(4).answer(9).note(3).state;
    assert_eq!(state.answers.get(cell(4)), None);
    assert_eq!(state.notes.get(cell(4)), Candidates::EMPTY);
}

#[test]
fn a_note_toggles_and_an_answer_clears_the_cells_own_notes() {
    let pencilled = Script::new_game(Modes::default()).select(0).note(2).note(7).note(2);
    assert_eq!(pencilled.state.notes.get(cell(0)), Candidates::EMPTY.with(digit(7)));
    let answered = pencilled.answer(3).state;
    assert_eq!(answered.notes.get(cell(0)), Candidates::EMPTY);
}

#[test]
fn every_command_advances_the_clock_by_the_time_since_the_last() {
    let state = Script::new_game(Modes::default()).wait(250).select(0).wait(100).select(1).state;
    assert_eq!((state.elapsed_ms, state.last_ms), (350, Some(1350)));
}

#[test]
fn nothing_is_entered_before_a_game_starts() {
    let script = Script { state: State::blank(), now_ms: 10 };
    assert_eq!(script.select(0).answer(5).state.answers.get(cell(0)), None);
}
