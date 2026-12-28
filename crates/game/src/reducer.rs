//! The game is a pure reducer: `apply(state, command) -> state` (D13).
//!
//! SKELETON. What is here proves the shape end to end: a new game, selecting a
//! cell, a bare answer or note, and the clock ticking. The entry rules, undo,
//! erase, the mistake modes, pause and suspend, restart and hints of
//! design.md §5 are not built yet; those actions leave the state as it was.

use engine::{Candidates, Cell, Digit};

use crate::command::{Action, Command, EntryKind, NewGame};
use crate::state::{Phase, State};

/// Things that happen in play are state, never errors, so this cannot fail.
/// A command that is refused returns the state with only the clock advanced.
pub fn apply(state: &State, command: &Command) -> State {
    let mut next = state.clone();
    if !matches!(command.action, Action::Wake) {
        tick(&mut next, command.now_ms);
    }
    match &command.action {
        Action::NewGame(game) => new_game(&mut next, game, command.now_ms),
        Action::SelectCell { cell } => next.selected = Some(*cell),
        Action::Enter { digit, kind } => enter(&mut next, *digit, *kind),
        Action::ToggleNotesMode => next.notes_mode = !next.notes_mode,
        Action::Erase
        | Action::Undo
        | Action::RequestHint
        | Action::DismissHint
        | Action::Restart
        | Action::Pause
        | Action::Resume
        | Action::Suspend
        | Action::Wake => {}
    }
    next
}

/// Adds the time since the clock last advanced, if it is running.
fn tick(state: &mut State, now_ms: u64) {
    if let Some(last_ms) = state.last_ms {
        state.elapsed_ms += now_ms.saturating_sub(last_ms);
        state.last_ms = Some(now_ms);
    }
}

fn new_game(state: &mut State, game: &NewGame, now_ms: u64) {
    *state = State {
        phase: Phase::Playing,
        level: game.level.clone(),
        puzzle_id: game.puzzle_id.clone(),
        givens: game.givens,
        solution: game.solution,
        mistakes_on: game.mistakes_on,
        hints_on: game.hints_on,
        last_ms: Some(now_ms),
        ..State::blank()
    };
}

fn enter(state: &mut State, digit: Digit, kind: EntryKind) {
    let Some(cell) = state.selected else { return };
    if state.phase != Phase::Playing || state.givens.get(cell).is_some() {
        return;
    }
    match kind {
        EntryKind::Answer => place_answer(state, cell, digit),
        EntryKind::Note => toggle_note(state, cell, digit),
    }
}

fn place_answer(state: &mut State, cell: Cell, digit: Digit) {
    state.answers.set(cell, Some(digit));
    state.notes.set(cell, Candidates::EMPTY);
}

fn toggle_note(state: &mut State, cell: Cell, digit: Digit) {
    if state.answers.get(cell).is_some() {
        return;
    }
    let notes = state.notes.get(cell);
    let toggled = if notes.contains(digit) { notes.without(digit) } else { notes.with(digit) };
    state.notes.set(cell, toggled);
}
