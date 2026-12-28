//! Hidden single: in one house, a digit has only one cell left to go in.
//!
//! This file is the pattern for every technique: one `find` that returns the
//! first step in the fixed search order (houses in `House::ALL` order, digits
//! ascending, cells ascending), a step built as design.md §4 tables it, and
//! `depends_on` taken from the candidates the reasoning needs to be absent.

use crate::board::Board;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::house::House;
use crate::step::{PatternCell, Placement, Role, Step, Technique};

pub fn find(board: &Board) -> Option<Step> {
    House::ALL.into_iter().find_map(|house| find_in(board, house))
}

fn find_in(board: &Board, house: House) -> Option<Step> {
    Digit::ALL.into_iter().find_map(|digit| {
        let mut spots =
            house.cells().into_iter().filter(|&cell| board.candidates(cell).contains(digit));
        let cell = spots.next()?;
        spots.next().is_none().then(|| step(board, house, cell, digit))
    })
}

fn step(board: &Board, house: House, cell: Cell, digit: Digit) -> Step {
    // The reasoning needs the digit absent from the house's other cells.
    let absent =
        house.cells().into_iter().filter(|&other| other != cell).map(|other| (other, digit));
    Step {
        technique: Technique::HiddenSingle,
        digits: vec![digit],
        pattern: vec![PatternCell { cell, role: Role::Target, candidates: board.candidates(cell) }],
        base: vec![house],
        cover: vec![],
        removes: vec![],
        places: Some(Placement { cell, digit }),
        depends_on: board.causes(absent),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::grid::Grid;
    use crate::step::Removal;

    fn cell(index: u8) -> Cell {
        Cell::new(index).unwrap()
    }

    fn digit(value: u8) -> Digit {
        Digit::new(value).unwrap()
    }

    fn board(text: &str) -> Board {
        Board::new(&text.parse::<Grid>().unwrap())
    }

    /// Row 0 lacks 1 and 2 in its first two cells, and a 1 further down
    /// column 1 leaves cell 0 as the only place for 1 in the row.
    const FIRES: &str =
        "003456789000000000000000000010000000000000000000000000000000000000000000000000000";

    /// The same row without the 1 below: both cells can still take 1 and 2.
    const QUIET: &str =
        "003456789000000000000000000000000000000000000000000000000000000000000000000000000";

    #[test]
    fn fires_when_a_digit_has_one_cell_left_in_a_house() {
        let step = find(&board(FIRES)).unwrap();
        assert_eq!(step.technique, Technique::HiddenSingle);
        assert_eq!(step.places, Some(Placement { cell: cell(0), digit: digit(1) }));
        assert_eq!(step.base, [House::row(0).unwrap()]);
        assert_eq!(step.digits, [digit(1)]);
        assert_eq!(step.pattern.len(), 1);
        assert_eq!(step.pattern[0].role, Role::Target);
        assert!(step.removes.is_empty() && step.cover.is_empty() && step.depends_on.is_empty());
    }

    #[test]
    fn stays_quiet_when_every_digit_has_two_cells() {
        assert_eq!(find(&board(QUIET)), None);
    }

    #[test]
    fn depends_on_the_step_that_cleared_the_other_cell() {
        let mut board = board(QUIET);
        let clearing = Step {
            technique: Technique::Pointing,
            digits: vec![digit(1)],
            pattern: vec![],
            base: vec![],
            cover: vec![],
            removes: vec![Removal { cell: cell(1), digit: digit(1) }],
            places: None,
            depends_on: vec![],
        };
        board.apply(&clearing, 3);
        let step = find(&board).unwrap();
        assert_eq!(step.places, Some(Placement { cell: cell(0), digit: digit(1) }));
        assert_eq!(step.depends_on, [3]);
    }
}
