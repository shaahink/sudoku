//! The game is a pure reducer: `apply(state, command) -> state` (D13). This
//! file decides which commands a phase accepts; what an entry does to the board
//! is in `entry`, what a hint says in `hint`, and the time in `clock`.

use crate::clock;
use crate::command::{Action, Command, NewGame};
use crate::entry;
use crate::hint;
use crate::puzzle::{self, NewGameError};
use crate::state::{Phase, State};

/// Things that happen in play are state, never errors: a refused command
/// returns the state with only the clock advanced. The one error is a new game
/// on a puzzle that cannot be played, which is a bug in whoever sent it.
pub fn apply(state: &State, command: &Command) -> Result<State, NewGameError> {
    let now_ms = command.now_ms;
    let mut next = state.clone();
    if command.action != Action::Wake {
        clock::advance(&mut next, now_ms);
    }
    match (&command.action, next.phase) {
        (Action::NewGame(game), _) => return new_game(game, now_ms),
        (Action::Restart, Phase::Playing | Phase::Paused | Phase::Won | Phase::Lost) => {
            return Ok(restart(next, now_ms));
        }
        (Action::Resume, Phase::Paused) => {
            next.phase = Phase::Playing;
            clock::start(&mut next, now_ms);
        }
        (Action::Wake, Phase::Playing) => clock::start(&mut next, now_ms),
        (action, Phase::Playing) => play(&mut next, action),
        (_, Phase::None | Phase::Paused | Phase::Won | Phase::Lost) => {}
    }
    Ok(next)
}

/// The commands that only mean something while the game is in play.
fn play(state: &mut State, action: &Action) {
    match action {
        Action::SelectCell { cell } => state.selected = Some(*cell),
        Action::Enter { digit, kind } => entry::enter(state, *digit, *kind),
        Action::Erase => entry::erase(state),
        Action::ToggleNotesMode => state.notes_mode = !state.notes_mode,
        Action::Undo => entry::undo(state),
        Action::RequestHint => hint::request(state),
        Action::DismissHint => state.hint = None,
        Action::Pause => {
            state.phase = Phase::Paused;
            clock::stop(state);
        }
        Action::Suspend => clock::stop(state),
        // `apply` has dealt with these, or they do nothing in play.
        Action::NewGame(_) | Action::Restart | Action::Resume | Action::Wake => {}
    }
}

fn new_game(game: &NewGame, now_ms: u64) -> Result<State, NewGameError> {
    puzzle::check(&game.givens, &game.solution)?;
    Ok(State {
        phase: Phase::Playing,
        level: game.level.clone(),
        puzzle_id: game.puzzle_id.clone(),
        givens: game.givens,
        solution: game.solution,
        mistakes_on: game.mistakes_on,
        repeats_shown: game.repeats_shown && !game.mistakes_on,
        hints_on: game.hints_on,
        last_ms: Some(now_ms),
        ..State::blank()
    })
}

/// The same puzzle and modes, as if just started.
fn restart(state: State, now_ms: u64) -> State {
    State {
        phase: Phase::Playing,
        last_ms: Some(now_ms),
        level: state.level,
        puzzle_id: state.puzzle_id,
        givens: state.givens,
        solution: state.solution,
        mistakes_on: state.mistakes_on,
        repeats_shown: state.repeats_shown,
        hints_on: state.hints_on,
        ..State::blank()
    }
}
