//! Reducer scenarios: scripts of commands and the state they should leave
//! (design.md §5, "Tests are command scripts"). One test binary; each area of
//! the rules is a module beside this file and shares `support`.

#[cfg(test)]
mod support;

mod basics;
mod clock;
mod entry;
mod modes;
#[cfg(test)]
mod new_game;
mod phases;
mod undo;
