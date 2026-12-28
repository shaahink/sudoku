//! One technique, one module, one `find(&Board) -> Option<Step>`.

use crate::board::Board;
use crate::step::{Step, Technique};

pub mod hidden_single;

/// The first step this technique finds on the board, or nothing.
pub fn find(technique: Technique, board: &Board) -> Option<Step> {
    match technique {
        Technique::HiddenSingle => hidden_single::find(board),
        // Not built yet. Each gets its own module beside `hidden_single` and
        // its own arm here.
        Technique::NakedSingle
        | Technique::Pointing
        | Technique::Claiming
        | Technique::NakedPair
        | Technique::HiddenPair => None,
    }
}

/// The step the grader takes next: the first one found by the earliest
/// technique on the ladder that finds any.
pub fn next_step(board: &Board) -> Option<Step> {
    Technique::LADDER.into_iter().find_map(|technique| find(technique, board))
}
