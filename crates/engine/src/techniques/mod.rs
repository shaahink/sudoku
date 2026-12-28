//! One technique, one module, one `find(&Board) -> Option<Step>`.

use crate::board::Board;
use crate::cell::Cell;
use crate::step::{PatternCell, Role, Step, Technique};

pub mod claiming;
pub mod hidden_pair;
pub mod hidden_single;
mod locked;
pub mod naked_pair;
pub mod naked_single;
pub mod pointing;
#[cfg(test)]
mod testing;

/// The first step this technique finds on the board, or nothing.
pub fn find(technique: Technique, board: &Board) -> Option<Step> {
    match technique {
        Technique::HiddenSingle => hidden_single::find(board),
        Technique::NakedSingle => naked_single::find(board),
        Technique::Pointing => pointing::find(board),
        Technique::Claiming => claiming::find(board),
        Technique::NakedPair => naked_pair::find(board),
        Technique::HiddenPair => hidden_pair::find(board),
    }
}

/// The step the grader takes next: the first one found by the earliest
/// technique on the ladder that finds any.
pub fn next_step(board: &Board) -> Option<Step> {
    Technique::LADDER.into_iter().find_map(|technique| find(technique, board))
}

/// The cells of a pattern whose cells all play the same part.
fn members(board: &Board, cells: &[Cell]) -> Vec<PatternCell> {
    cells
        .iter()
        .map(|&cell| PatternCell { cell, role: Role::Member, candidates: board.candidates(cell) })
        .collect()
}
