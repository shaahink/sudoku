//! The check a save must pass before it is played on (design.md §8). Every
//! state `apply` returns passes it, so a save that fails was damaged or edited.
//! A value out of its range never gets this far: the types refuse to parse it.

use engine::{Candidates, Cell, Digit};

use crate::puzzle;
use crate::state::{FORMAT, HINT_LIMIT, MISTAKE_LIMIT, Phase, State, UNDO_LIMIT, UndoStep};

pub fn is_consistent(state: &State) -> bool {
    if state.phase == Phase::None {
        return *state == State::blank();
    }
    state.v == FORMAT
        && puzzle::check(&state.givens, &state.solution).is_ok()
        && Cell::all()
            .all(|cell| may_hold(state, cell, state.answers.get(cell), state.notes.get(cell)))
        && !(state.mistakes_on && state.repeats_shown)
        && counts_fit(state)
        && phase_fits(state)
        && undo_fits(state)
}

/// A given holds nothing of hers, and no cell holds both an answer and notes.
fn may_hold(state: &State, cell: Cell, answer: Option<Digit>, notes: Candidates) -> bool {
    if state.givens.get(cell).is_some() {
        return answer.is_none() && notes.is_empty();
    }
    answer.is_none() || notes.is_empty()
}

fn counts_fit(state: &State) -> bool {
    let most_mistakes = if state.mistakes_on { MISTAKE_LIMIT } else { 0 };
    let most_hints = if state.hints_on { HINT_LIMIT } else { 0 };
    state.mistakes <= most_mistakes
        && state.hints_used <= most_hints
        && (state.hints_on || state.hint.is_none())
}

fn phase_fits(state: &State) -> bool {
    let expected = if state.is_solved() {
        Phase::Won
    } else if state.mistakes >= MISTAKE_LIMIT {
        Phase::Lost
    } else {
        Phase::Playing
    };
    match state.phase {
        Phase::Playing => expected == Phase::Playing,
        // The clock runs only in play.
        Phase::Paused => expected == Phase::Playing && state.last_ms.is_none(),
        ended => expected == ended && state.last_ms.is_none(),
    }
}

/// Undo must not be able to write what the board itself may not hold.
fn undo_fits(state: &State) -> bool {
    let fits = |step: &UndoStep| {
        step.changes.iter().all(|before| may_hold(state, before.cell, before.answer, before.notes))
    };
    state.undo.len() <= UNDO_LIMIT && state.undo.iter().all(fits)
}
