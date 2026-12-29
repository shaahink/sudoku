//! Mistakes on and mistakes off (design.md §5). Cells 0, 1 and 2 are empty in
//! row 0 of the fixture; their answers are 9, 2 and 1.

use crate::support::{CHECKED, Modes, REPEATS, Script, UNCHECKED, empties, notes, right, wrong};
use game::{Action, Phase};

/// The shape of the recorded game in `docs/reference-app.md`, on a bank puzzle.
#[test]
fn eleven_correct_answers_then_one_wrong_leave_the_counter_at_one() {
    let cells = empties();
    let script = Script::new_game(CHECKED).solve(&cells[..11]);
    assert_eq!((script.state.mistakes, script.state.phase), (0, Phase::Playing));
    let twelfth = cells[11];
    let script = script.select(twelfth).answer(wrong(twelfth, 0));
    assert_eq!((script.state.mistakes, script.state.phase), (1, Phase::Playing));
    assert_eq!(script.answer_at(twelfth), Some(wrong(twelfth, 0)));
    assert!(cells[..11].iter().all(|&index| script.answer_at(index) == Some(right(index))));
    assert_eq!(script.state.answers.filled(), 12);
}

#[test]
fn the_third_mistake_loses_and_stops_the_clock() {
    let two = Script::new_game(CHECKED).select(0).answer(5).select(1).answer(5);
    assert_eq!((two.state.mistakes, two.state.phase), (2, Phase::Playing));
    let lost = two.select(2).wait(400).answer(5);
    assert_eq!((lost.state.mistakes, lost.state.phase), (3, Phase::Lost));
    assert_eq!((lost.state.elapsed_ms, lost.state.last_ms), (400, None));
    assert_eq!(lost.answer_at(2), Some(5));
}

#[test]
fn a_correct_answer_is_settled_and_only_undo_takes_it_back() {
    let settled = Script::new_game(CHECKED).select(0).answer(9);
    assert_eq!(settled.clone().answer(5).state, settled.state);
    assert_eq!(settled.clone().answer(9).state, settled.state);
    assert_eq!(settled.clone().erase().state, settled.state);
    assert_eq!(settled.undo().answer_at(0), None);
}

#[test]
fn a_wrong_digit_clears_its_own_cells_notes_and_no_others() {
    let script = Script::new_game(CHECKED).select(1).note(5).note(9).select(0).note(3).answer(5);
    assert_eq!(script.notes_at(1), notes(&[5, 9]));
    assert!(script.notes_at(0).is_empty());
}

#[test]
fn tapping_the_wrong_digit_again_clears_it_and_counts_no_mistake() {
    let script = Script::new_game(CHECKED).select(0).answer(5).answer(5);
    assert_eq!((script.answer_at(0), script.state.mistakes), (None, 1));
}

#[test]
fn a_wrong_digit_can_be_replaced_and_each_wrong_one_counts() {
    let script = Script::new_game(CHECKED).select(0).answer(5).answer(6);
    assert_eq!((script.answer_at(0), script.state.mistakes), (Some(6), 2));
    let script = script.answer(9);
    assert_eq!((script.answer_at(0), script.state.mistakes), (Some(9), 2));
}

#[test]
fn an_undone_mistake_stays_counted() {
    let script = Script::new_game(CHECKED).select(0).answer(5).undo();
    assert_eq!((script.answer_at(0), script.state.mistakes), (None, 1));
    let lost = script.answer(5).undo().answer(5);
    assert_eq!(lost.state.phase, Phase::Lost);
}

#[test]
fn with_mistakes_off_any_answer_can_be_changed_cleared_or_erased() {
    let script = Script::new_game(UNCHECKED).select(0).answer(9);
    assert_eq!(script.clone().answer(5).answer_at(0), Some(5));
    assert_eq!(script.clone().answer(9).answer_at(0), None);
    assert_eq!(script.erase().answer_at(0), None);
}

#[test]
fn with_mistakes_off_a_full_but_wrong_grid_gives_no_signal() {
    let cells = empties();
    let (last, rest) = cells.split_last().unwrap();
    let full = Script::new_game(UNCHECKED).solve(rest).select(*last).answer(wrong(*last, 0));
    assert_eq!(full.state.answers.filled(), cells.len());
    assert_eq!((full.state.phase, full.state.mistakes), (Phase::Playing, 0));
    assert!(full.state.last_ms.is_some());
    assert_eq!(full.answer(right(*last)).state.phase, Phase::Won);
}

/// Row 0 holds a given 5, and 6 is in cell 0's box. 3 is wrong in cell 0 too,
/// but nothing it can see holds one.
#[test]
fn with_repeats_shown_attempts_are_unlimited_and_only_a_repeat_keeps_the_notes() {
    let start = Script::new_game(REPEATS).select(1).note(3).note(5).select(0);
    let repeat = start.clone().answer(5).answer(6).answer(5).answer(6).answer(5);
    assert_eq!((repeat.state.mistakes, repeat.state.phase), (0, Phase::Playing));
    assert_eq!((repeat.answer_at(0), repeat.notes_at(1)), (Some(5), notes(&[3, 5])));
    // Wrong, but it repeats nothing: treated like any answer.
    assert_eq!(start.answer(3).notes_at(1), notes(&[5]));
}

#[test]
fn a_repeat_of_her_own_answer_counts_as_one_too() {
    let script = Script::new_game(REPEATS).select(0).answer(9).select(3).note(9);
    let script = script.select(2).answer(9);
    assert_eq!(script.notes_at(3), notes(&[9]));
}

#[test]
fn repeats_are_shown_only_with_mistakes_off() {
    let state = Script::new_game(Modes { repeats_shown: true, ..CHECKED }).state;
    assert!(state.mistakes_on && !state.repeats_shown);
}

/// Everything the two modes do differently, on one script.
#[test]
fn the_same_script_under_both_modes() {
    let play = |modes: Modes| {
        let script = Script::new_game(modes).select(1).note(5).note(7);
        script.select(0).answer(5).answer(9).erase().select(2).answer(5).answer(6)
    };
    let (on, off) = (play(CHECKED), play(UNCHECKED));
    // Two wrong digits in cell 2 after one in cell 0: three mistakes, or none.
    assert_eq!((on.state.mistakes, on.state.phase), (3, Phase::Lost));
    assert_eq!((off.state.mistakes, off.state.phase), (0, Phase::Playing));
    // The wrong 5 cleaned up only where nothing knows it is wrong.
    assert_eq!((on.notes_at(1), off.notes_at(1)), (notes(&[5, 7]), notes(&[7])));
    // Erase was refused on the correct 9 only where it is known to be correct.
    assert_eq!((on.answer_at(0), off.answer_at(0)), (Some(9), None));
    assert_eq!((on.answer_at(2), off.answer_at(2)), (Some(6), Some(6)));
}

#[test]
fn restart_keeps_the_modes() {
    for modes in [CHECKED, UNCHECKED, REPEATS] {
        let state = Script::new_game(modes).send(Action::Restart).state;
        assert_eq!((state.mistakes_on, state.hints_on), (modes.mistakes_on, modes.hints_on));
        assert_eq!(state.repeats_shown, modes.repeats_shown);
    }
}
