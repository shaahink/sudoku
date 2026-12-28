//! Naked single: a cell has only one digit left that can go in it.
//!
//! Search order: cells ascending. The step names no house, because the digits
//! that rule the others out may sit in any of the cell's three.

use crate::board::Board;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::step::{PatternCell, Placement, Role, Step, Technique};

pub fn find(board: &Board) -> Option<Step> {
    Cell::all().find_map(|cell| {
        let digit = board.candidates(cell).only()?;
        Some(step(board, cell, digit))
    })
}

fn step(board: &Board, cell: Cell, digit: Digit) -> Step {
    // The reasoning needs every other digit absent from the cell.
    let absent = Digit::ALL.into_iter().filter(|&other| other != digit).map(|other| (cell, other));
    Step {
        technique: Technique::NakedSingle,
        digits: vec![digit],
        pattern: vec![PatternCell { cell, role: Role::Target, candidates: board.candidates(cell) }],
        base: vec![],
        cover: vec![],
        removes: vec![],
        places: Some(Placement { cell, digit }),
        depends_on: board.causes(absent),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::techniques::testing::{board, cell, clear, digit};

    /// Cell 0 sees 1 to 4 in its row, 5 to 7 in its column and 8 in its box.
    const FIRES: &str =
        "000123400080000000000000000500000000600000000700000000000000000000000000000000000";

    /// The same without the 8: cell 0 can take 8 or 9.
    const QUIET: &str =
        "000123400000000000000000000500000000600000000700000000000000000000000000000000000";

    #[test]
    fn fires_when_a_cell_has_one_digit_left() {
        let step = find(&board(FIRES)).unwrap();
        let nine = digit(9);
        let target = PatternCell {
            cell: cell(0),
            role: Role::Target,
            candidates: [nine].into_iter().collect(),
        };
        let expected = Step {
            technique: Technique::NakedSingle,
            digits: vec![nine],
            pattern: vec![target],
            base: vec![],
            cover: vec![],
            removes: vec![],
            places: Some(Placement { cell: cell(0), digit: nine }),
            depends_on: vec![],
        };
        assert_eq!(step, expected);
    }

    #[test]
    fn stays_quiet_when_every_cell_has_two_digits_left() {
        assert_eq!(find(&board(QUIET)), None);
    }

    #[test]
    fn depends_on_the_step_that_cleared_the_cells_other_digit() {
        let mut board = board(QUIET);
        clear(&mut board, 1, 9, 2);
        clear(&mut board, 0, 8, 3);
        let step = find(&board).unwrap();
        assert_eq!(step.places, Some(Placement { cell: cell(0), digit: digit(9) }));
        assert_eq!(step.depends_on, [3]);
    }

    #[test]
    fn does_not_fire_again_on_the_cell_it_filled() {
        let mut board = board(FIRES);
        let step = find(&board).unwrap();
        board.apply(&step, 0);
        assert_eq!(find(&board), None);
    }
}
