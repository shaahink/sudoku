//! Short names for the technique tests.

use crate::board::Board;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::grid::Grid;
use crate::step::{PatternCell, Removal, Role, Step, Technique};

pub fn cell(index: u8) -> Cell {
    Cell::new(index).unwrap()
}

pub fn digit(value: u8) -> Digit {
    Digit::new(value).unwrap()
}

pub fn board(text: &str) -> Board {
    Board::new(&text.parse::<Grid>().unwrap())
}

/// Every listed digit removed from every listed cell, cell by cell.
pub fn removals(cells: &[u8], digits: &[u8]) -> Vec<Removal> {
    cells
        .iter()
        .flat_map(|&at| digits.iter().map(move |&d| Removal { cell: cell(at), digit: digit(d) }))
        .collect()
}

/// Takes one candidate off the board as if step `index` had removed it.
pub fn clear(board: &mut Board, at: u8, what: u8, index: usize) {
    let step = Step {
        technique: Technique::Pointing,
        digits: vec![digit(what)],
        pattern: vec![],
        base: vec![],
        cover: vec![],
        removes: removals(&[at], &[what]),
        places: None,
        depends_on: vec![],
    };
    board.apply(&step, index);
}

/// Pattern cells that are all members, each with the digits it could hold.
pub fn members(cells: &[(u8, &[u8])]) -> Vec<PatternCell> {
    cells
        .iter()
        .map(|&(at, digits)| PatternCell {
            cell: cell(at),
            role: Role::Member,
            candidates: digits.iter().map(|&d| digit(d)).collect(),
        })
        .collect()
}
