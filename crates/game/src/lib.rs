//! One sitting: the state, the commands, the reducer, and the saved-game
//! format. Depends on `engine`. Still pure: no I/O, no clock, no web types.

#![forbid(unsafe_code)]
#![deny(clippy::print_stdout, clippy::print_stderr)]

mod boundary;
mod clock;
mod command;
mod consistency;
mod entry;
mod hint;
mod notes;
mod puzzle;
mod reducer;
mod save;
mod state;

pub use boundary::{BoundaryError, apply_json, load_json};
pub use command::{Action, Command, EntryKind, NewGame};
pub use notes::{Notes, NotesLength};
pub use puzzle::NewGameError;
pub use reducer::apply;
pub use save::{LoadProblem, Loaded, load};
pub use state::{
    CellChange, FORMAT, HINT_LIMIT, Hint, MISTAKE_LIMIT, Phase, State, UNDO_LIMIT, UndoStep,
};
