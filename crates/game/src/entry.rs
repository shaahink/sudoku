//! What Enter, Erase and Undo do to the board (design.md §5, "Rules in the
//! reducer"). The caller has already checked that the game is in play.

use engine::{Candidates, Cell, Digit, peers};

use crate::clock;
use crate::command::EntryKind;
use crate::state::{CellChange, MISTAKE_LIMIT, Phase, State, UNDO_LIMIT, UndoStep};

pub fn enter(state: &mut State, digit: Digit, kind: EntryKind) {
    let Some(cell) = open_cell(state) else { return };
    match kind {
        EntryKind::Answer if state.answers.get(cell) == Some(digit) => clear(state, cell),
        EntryKind::Answer => answer(state, cell, digit),
        EntryKind::Note => toggle_note(state, cell, digit),
    }
}

pub fn erase(state: &mut State) {
    let Some(cell) = open_cell(state) else { return };
    if state.answers.get(cell).is_some() || !state.notes.get(cell).is_empty() {
        clear(state, cell);
    }
}

/// A counted mistake stays counted: only the board goes back.
pub fn undo(state: &mut State) {
    let Some(step) = state.undo.pop() else { return };
    for before in step.changes {
        put(state, before);
    }
    state.hint = None;
}

/// The selected cell, unless it is a given or settled.
fn open_cell(state: &State) -> Option<Cell> {
    let cell = state.selected?;
    let fixed = state.givens.get(cell).is_some() || is_settled(state, cell);
    (!fixed).then_some(cell)
}

/// With mistakes on, a correct answer is known to be a fact and stays (D39).
fn is_settled(state: &State, cell: Cell) -> bool {
    let answer = state.answers.get(cell);
    state.mistakes_on && answer.is_some() && answer == state.solution.get(cell)
}

fn answer(state: &mut State, cell: Cell, digit: Digit) {
    let is_mistake = state.mistakes_on && state.solution.get(cell) != Some(digit);
    let mut writes = vec![CellChange { cell, answer: Some(digit), notes: Candidates::EMPTY }];
    // A digit that shows red is not a fact, so it takes no notes with it.
    if !is_mistake && !is_shown_repeat(state, cell, digit) {
        writes.extend(cleaned_peers(state, cell, digit));
    }
    write(state, writes);
    if is_mistake {
        count_mistake(state);
    } else if state.is_solved() {
        finish(state, Phase::Won);
    }
}

/// Mistakes are off, repeats show red, and this digit already stands in the
/// cell's row, column or box. The solution is not consulted.
fn is_shown_repeat(state: &State, cell: Cell, digit: Digit) -> bool {
    state.repeats_shown
        && peers(cell)
            .into_iter()
            .any(|peer| state.givens.get(peer).or(state.answers.get(peer)) == Some(digit))
}

/// The notes that lose this digit because it now stands in their row, column or box.
fn cleaned_peers(state: &State, cell: Cell, digit: Digit) -> Vec<CellChange> {
    peers(cell)
        .into_iter()
        .filter(|&peer| state.notes.get(peer).contains(digit))
        .map(|peer| CellChange {
            cell: peer,
            answer: None,
            notes: state.notes.get(peer).without(digit),
        })
        .collect()
}

fn count_mistake(state: &mut State) {
    state.mistakes = state.mistakes.saturating_add(1);
    if state.mistakes >= MISTAKE_LIMIT {
        finish(state, Phase::Lost);
    }
}

fn finish(state: &mut State, phase: Phase) {
    state.phase = phase;
    clock::stop(state);
}

/// Refused on an answer: replacing it in silence is the slip she wants to avoid.
fn toggle_note(state: &mut State, cell: Cell, digit: Digit) {
    if state.answers.get(cell).is_some() {
        return;
    }
    let notes = state.notes.get(cell);
    let toggled = if notes.contains(digit) { notes.without(digit) } else { notes.with(digit) };
    write(state, vec![CellChange { cell, answer: None, notes: toggled }]);
}

fn clear(state: &mut State, cell: Cell) {
    write(state, vec![CellChange { cell, answer: None, notes: Candidates::EMPTY }]);
}

/// Every change to the board goes through here, as one step of Undo. A hint
/// was worked out for the board as it stood, so it goes.
fn write(state: &mut State, writes: Vec<CellChange>) {
    let changes = writes.into_iter().map(|change| put(state, change)).collect();
    if state.undo.len() >= UNDO_LIMIT {
        state.undo.remove(0);
    }
    state.undo.push(UndoStep { changes });
    state.hint = None;
}

/// Sets what one cell holds, and returns what it held before.
fn put(state: &mut State, change: CellChange) -> CellChange {
    let cell = change.cell;
    let before = CellChange { cell, answer: state.answers.get(cell), notes: state.notes.get(cell) };
    state.answers.set(cell, change.answer);
    state.notes.set(cell, change.notes);
    before
}
