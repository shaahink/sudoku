//! Reducer scenarios: scripts of commands and the state they should leave
//! (design.md §5, "Tests are command scripts"). One test binary; each area of
//! the rules is a module beside this file and shares `support`.

#[cfg(test)]
mod support;

mod skeleton;
