//! One sitting: the state, the commands, the reducer, and the saved-game
//! format. Depends on `engine`. Still pure: no I/O, no clock, no web types.

#![forbid(unsafe_code)]
#![deny(clippy::print_stdout, clippy::print_stderr)]

mod boundary;
mod command;
mod notes;
mod reducer;
mod save;
mod state;

pub use boundary::{BoundaryError, apply_json, load_json};
pub use command::{Action, Command, EntryKind, NewGame};
pub use notes::{Notes, NotesLength};
pub use reducer::apply;
pub use save::{LoadProblem, Loaded, load};
pub use state::{CellChange, FORMAT, Hint, Phase, State, UNDO_LIMIT, UndoStep};
