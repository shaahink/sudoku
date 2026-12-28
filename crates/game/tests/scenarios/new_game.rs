//! What `NewGame` refuses, and that Restart is a new game on the same puzzle.

use crate::support::{CHECKED, Script, UNCHECKED, cell, digit, fixture_game, solution};
use engine::Grid;
use game::{Action, Command, NewGame, NewGameError, Phase, apply};

fn refusal(edit: impl Fn(&mut NewGame)) -> NewGameError {
    let mut game = fixture_game(CHECKED);
    edit(&mut game);
    let before = Script::in_phase(Phase::Playing).state;
    apply(&before, &Command { now_ms: 5000, action: Action::NewGame(Box::new(game)) }).unwrap_err()
}

#[test]
fn a_solution_that_is_not_a_complete_valid_grid_is_refused() {
    let hole = refusal(|game| game.solution.set(cell(0), None));
    assert_eq!(hole, NewGameError::SolutionNotValid);
    // Cell 0 holds 9; a second 1 in its row, column or box breaks the grid.
    let clash = refusal(|game| game.solution.set(cell(0), Some(digit(1))));
    assert_eq!(clash, NewGameError::SolutionNotValid);
    // Rows 0 and 3 swapped, across two bands: rows and columns hold, boxes do not.
    let boxes = refusal(|game| {
        let text = solution().to_string();
        let row = |index: usize| &text[index * 9..index * 9 + 9];
        let order = [3, 1, 2, 0, 4, 5, 6, 7, 8].map(row).concat();
        game.solution = order.parse().unwrap();
        game.givens = Grid::EMPTY;
    });
    assert_eq!(boxes, NewGameError::SolutionNotValid);
}

#[test]
fn a_given_that_is_not_the_solutions_digit_is_refused() {
    let error = refusal(|game| game.givens.set(cell(4), Some(digit(6))));
    assert_eq!(error, NewGameError::GivenDisagrees(cell(4)));
}

#[test]
fn a_puzzle_with_nothing_left_to_play_is_refused() {
    assert_eq!(refusal(|game| game.givens = solution()), NewGameError::NothingToPlay);
}

#[test]
fn a_new_game_carries_nothing_over() {
    for phase in [Phase::Playing, Phase::Paused, Phase::Won, Phase::Lost] {
        let mut script = Script::in_phase(phase);
        script.now_ms = 1000;
        let again = script.send(Action::NewGame(Box::new(fixture_game(UNCHECKED))));
        assert_eq!(again.state, Script::new_game(UNCHECKED).state);
    }
}

#[test]
fn restart_is_a_new_game_on_the_same_puzzle() {
    for phase in [Phase::Playing, Phase::Paused, Phase::Won, Phase::Lost] {
        let mut script = Script::in_phase(phase);
        script.state.notes_mode = true;
        script.state.hints_used = 2;
        script.now_ms = 1000;
        assert_eq!(script.send(Action::Restart).state, Script::new_game(CHECKED).state);
    }
}
