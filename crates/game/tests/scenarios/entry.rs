//! Entering and erasing, where both mistake modes agree. Cells 0, 1 and 2 are
//! empty in row 0 of the fixture; their answers are 9, 2 and 1.

use crate::support::{CHECKED, Modes, Script, UNCHECKED, cell, empties, notes, right, solution};
use game::{Hint, Phase};

const BOTH: [Modes; 2] = [CHECKED, UNCHECKED];

#[test]
fn an_answer_clears_its_digit_from_the_notes_that_see_it_and_no_others() {
    for modes in BOTH {
        // Every empty cell holds the digit and one other.
        let pencilled = empties()
            .into_iter()
            .fold(Script::new_game(modes), |script, index| script.select(index).note(9).note(4));
        let state = pencilled.select(0).answer(9).state;
        for index in empties().into_iter().filter(|&index| index != 0) {
            let (here, placed) = (cell(index), cell(0));
            let sees = here.row() == placed.row()
                || here.column() == placed.column()
                || here.box_index() == placed.box_index();
            let expected = if sees { notes(&[4]) } else { notes(&[4, 9]) };
            assert_eq!(state.notes.get(here), expected, "cell {index}, {modes:?}");
        }
        assert!(state.notes.get(cell(0)).is_empty());
    }
}

#[test]
fn a_note_typed_into_a_cell_that_holds_an_answer_is_refused() {
    for modes in BOTH {
        for value in [right(0), 5] {
            let answered = Script::new_game(modes).select(0).answer(value);
            assert_eq!(answered.clone().note(3).state, answered.state);
            assert_eq!(answered.clone().note(value).state, answered.state);
        }
    }
}

#[test]
fn erase_clears_an_answer_or_all_the_notes_in_one_step() {
    for modes in BOTH {
        let answered = Script::new_game(modes).select(0).answer(5).erase();
        assert_eq!(answered.answer_at(0), None);
        assert_eq!(answered.state.undo.len(), 2);

        let pencilled = Script::new_game(modes).select(0).note(1).note(2).note(3).erase();
        assert!(pencilled.notes_at(0).is_empty());
        assert_eq!(pencilled.state.undo.len(), 4);
        assert_eq!(pencilled.undo().notes_at(0), notes(&[1, 2, 3]));
    }
}

#[test]
fn erasing_nothing_changes_nothing() {
    let script = Script::in_phase(Phase::Playing);
    let empty = script.clone().select(2);
    assert_eq!(empty.clone().erase().state, empty.state);
    let given = script.select(4);
    assert_eq!(given.clone().erase().state, given.state);
}

#[test]
fn with_no_cell_selected_nothing_is_entered_or_erased() {
    let script = Script::new_game(CHECKED);
    assert_eq!(script.clone().answer(5).note(5).erase().state, script.state);
}

#[test]
fn a_change_to_the_board_clears_the_hint_on_show() {
    let shown = Script::in_phase(Phase::Playing);
    assert_eq!(shown.state.hint, Some(Hint::Stuck));
    assert_eq!(shown.clone().answer(2).state.hint, None);
    assert_eq!(shown.clone().answer(5).state.hint, None);
    assert_eq!(shown.clone().note(3).state.hint, None);
    assert_eq!(shown.clone().erase().state.hint, None);
    assert_eq!(shown.undo().state.hint, None);
}

#[test]
fn a_command_that_leaves_the_board_alone_keeps_the_hint() {
    let shown = Script::in_phase(Phase::Playing);
    let hint = Some(Hint::Stuck);
    assert_eq!(shown.clone().select(2).erase().state.hint, hint);
    assert_eq!(shown.clone().select(0).answer(5).note(5).state.hint, hint);
    assert_eq!(shown.clone().send(game::Action::ToggleNotesMode).state.hint, hint);
    let back = shown.send(game::Action::Pause).send(game::Action::Resume);
    assert_eq!(back.state.hint, hint);
}

#[test]
fn a_full_and_correct_grid_wins_and_stops_the_clock() {
    for modes in BOTH {
        let cells = empties();
        let (last, rest) = cells.split_last().unwrap();
        let nearly = Script::new_game(modes).solve(rest);
        assert_eq!(nearly.state.phase, Phase::Playing);
        let won = nearly.wait(700).solve(&[*last]).state;
        assert_eq!((won.phase, won.elapsed_ms, won.last_ms), (Phase::Won, 700, None));
        assert!(cells.iter().all(|&i| won.answers.get(cell(i)) == solution().get(cell(i))));
    }
}
