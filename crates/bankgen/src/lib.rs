//! Makes the shipped puzzle bank: reads the public bank, regrades each puzzle
//! with the engine and keeps the ones that fit a level (design.md §4, "The bank").

#![forbid(unsafe_code)]

mod assess;
mod fingerprint;
mod levels;
mod levels_file;
mod output;
mod report;
mod select;
mod source;

pub use assess::{Assessment, Graded, assess, assess_all, is_symmetric};
pub use fingerprint::Grader;
pub use levels::{Level, Need, Table};
pub use levels_file::{LevelsError, Problem};
pub use output::{BankInfo, LevelCounts, level_file};
pub use report::report;
pub use select::{LevelTally, Selection, select};
pub use source::{LineError, Rating, Source, SourceLine};
