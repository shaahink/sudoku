//! Undo takes back one Enter or Erase, exactly (design.md §5).

use crate::support::{CHECKED, Script, UNCHECKED, notes};
use game::{Phase, UNDO_LIMIT};

#[test]
fn undo_puts_back_the_notes_a_clean_up_removed() {
    // Cell 1 shares a row with cell 0, cell 9 a column, cell 10 a box.
    let pencilled = [1, 9, 10]
        .into_iter()
        .fold(Script::new_game(CHECKED), |script, index| script.select(index).note(9).note(4));
    let pencilled = pencilled.select(0).note(9).note(1);
    let answered = pencilled.clone().answer(9);
    assert_eq!(answered.notes_at(9), notes(&[4]));
    let back = answered.undo();
    assert_eq!(back.state, pencilled.state);
}

#[test]
fn undo_steps_over_a_refused_entry_and_a_selection() {
    let script = Script::new_game(CHECKED).select(1).note(3).select(0).answer(9);
    let refused = script.answer(5).erase().note(2).select(4).answer(5);
    assert_eq!(refused.state.undo.len(), 2);
    let back = refused.undo();
    assert_eq!((back.answer_at(0), back.notes_at(1)), (None, notes(&[3])));
}

#[test]
fn undo_with_nothing_to_take_back_changes_nothing() {
    let script = Script::new_game(CHECKED).select(0);
    assert_eq!(script.clone().undo().state, script.state);
}

#[test]
fn undo_puts_back_an_erased_answer() {
    let script = Script::new_game(UNCHECKED).select(0).answer(5).erase().undo();
    assert_eq!(script.answer_at(0), Some(5));
}

#[test]
fn at_most_200_steps_are_kept_and_the_oldest_go_first() {
    let first = Script::new_game(CHECKED).select(0).note(1).note(2);
    let toggled = (0..UNDO_LIMIT).fold(first, |script, _| script.note(3));
    assert_eq!(UNDO_LIMIT, 200);
    assert_eq!(toggled.state.undo.len(), 200);
    // Ten more than there are steps: what the first two did can no longer be undone.
    let back = (0..210).fold(toggled, |script, _| script.undo());
    assert_eq!(back.notes_at(0), notes(&[1, 2]));
    assert!(back.state.undo.is_empty());
}

#[test]
fn restart_leaves_nothing_to_undo() {
    let script = Script::in_phase(Phase::Playing).send(game::Action::Restart);
    assert!(script.state.undo.is_empty());
}
