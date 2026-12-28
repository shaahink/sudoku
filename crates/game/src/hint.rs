//! What asking for a hint does (design.md §5, "Hints"). The caller has already
//! checked that the game is in play.

use engine::{Board, Cell, Grid, HintOutcome, Step};

use crate::state::{HINT_LIMIT, Hint, State};

pub fn request(state: &mut State) {
    if !state.hints_on || state.hints_used >= HINT_LIMIT || shows_a_chain(state) {
        return;
    }
    let hint = outcome(state);
    if matches!(hint, Hint::Chain { .. }) {
        state.hints_used = state.hints_used.saturating_add(1);
    }
    state.hint = Some(hint);
}

/// Any change to the board clears the hint, so a chain on show is the answer
/// to this board. Asking again would charge her twice for the same one.
const fn shows_a_chain(state: &State) -> bool {
    matches!(state.hint, Some(Hint::Chain { .. }))
}

fn outcome(state: &State) -> Hint {
    if !state.mistakes_on && has_wrong_answer(state) {
        return Hint::BoardWrong;
    }
    let grid = known(state);
    match engine::hint(&grid) {
        HintOutcome::Chain(steps) => Hint::Chain { steps: as_she_sees(&grid, steps) },
        HintOutcome::Solved => Hint::Solved,
        HintOutcome::Stuck => Hint::Stuck,
    }
}

fn has_wrong_answer(state: &State) -> bool {
    Cell::all().any(|cell| {
        let answer = state.answers.get(cell);
        answer.is_some() && answer != state.solution.get(cell)
    })
}

/// The givens and the answers that match the solution. With mistakes on a
/// wrong digit is already red, so the hint works as if its cell were empty.
fn known(state: &State) -> Grid {
    let mut grid = state.givens;
    for cell in Cell::all() {
        let answer = state.answers.get(cell);
        if answer.is_some() && answer == state.solution.get(cell) {
            grid.set(cell, answer);
        }
    }
    grid
}

/// The engine records a cell's candidates as they stood in its whole walk, where
/// a step this hint leaves out may have removed one. She would see a digit
/// missing with nothing to explain it, so the candidates are taken again from
/// the board and the hint's own earlier steps alone.
fn as_she_sees(grid: &Grid, mut steps: Vec<Step>) -> Vec<Step> {
    let mut board = Board::new(grid);
    for (index, step) in steps.iter_mut().enumerate() {
        for part in &mut step.pattern {
            part.candidates = board.candidates(part.cell);
        }
        board.apply(step, index);
    }
    steps
}
