//! Sudoku itself: the grid, candidates, techniques, the grader and a
//! brute-force solver. Pure: no I/O, no clock, no randomness, no web types.

#![forbid(unsafe_code)]
#![deny(clippy::print_stdout, clippy::print_stderr)]

mod board;
mod candidates;
mod cell;
mod digit;
mod error;
mod grade;
mod grid;
mod hint;
mod house;
mod solver;
mod step;
pub mod techniques;

pub use board::Board;
pub use candidates::Candidates;
pub use cell::Cell;
pub use digit::Digit;
pub use error::{GridError, OutOfRange};
pub use grade::{Grade, Path, grade, walk};
pub use grid::Grid;
pub use hint::{HintOutcome, hint};
pub use house::{House, HouseIndex, peers};
pub use solver::{Solutions, solve};
pub use step::{PatternCell, Placement, Removal, Role, Step, Technique};
