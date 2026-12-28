//! Claiming: in one row or column, a digit's cells all lie in one box, so the
//! digit can be removed from the rest of that box.
//!
//! Search order: rows, then columns, digits ascending in each.

use crate::board::Board;
use crate::house::House;
use crate::step::{Step, Technique};
use crate::techniques::locked;

pub fn find(board: &Board) -> Option<Step> {
    let lines = House::ALL.into_iter().filter(|house| house.is_line());
    locked::find(board, Technique::Claiming, lines)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::techniques::testing::{board, clear, digit, members, removals};

    /// Row 0 is full outside box 0, so the row's 1 is in that box.
    const FIRES: &str =
        "000234567000000000000000000000000000000000000000000000000000000000000000000000000";

    /// The same with cell 3 empty: the row's 1 can also go there.
    const QUIET: &str =
        "000034567000000000000000000000000000000000000000000000000000000000000000000000000";

    #[test]
    fn fires_when_a_rows_digit_is_confined_to_one_box() {
        let expected = Step {
            technique: Technique::Claiming,
            digits: vec![digit(1)],
            pattern: members(&[(0, &[1, 8, 9]), (1, &[1, 8, 9]), (2, &[1, 8, 9])]),
            base: vec![House::row(0).unwrap()],
            cover: vec![House::box_(0).unwrap()],
            removes: removals(&[9, 10, 11, 18, 19, 20], &[1]),
            places: None,
            depends_on: vec![],
        };
        assert_eq!(find(&board(FIRES)), Some(expected));
    }

    #[test]
    fn fires_from_a_column_too() {
        let turned =
            "000000000000000000000000000200000000300000000400000000500000000600000000700000000";
        let step = find(&board(turned)).unwrap();
        assert_eq!(step.base, [House::column(0).unwrap()]);
        assert_eq!(step.removes, removals(&[1, 2, 10, 11, 19, 20], &[1]));
    }

    #[test]
    fn stays_quiet_when_the_digit_has_a_cell_outside_the_box() {
        assert_eq!(find(&board(QUIET)), None);
    }

    #[test]
    fn depends_on_the_step_that_cleared_the_cell_outside_the_box() {
        let mut board = board(QUIET);
        clear(&mut board, 3, 1, 4);
        clear(&mut board, 9, 1, 6);
        let step = find(&board).unwrap();
        assert_eq!(step.digits, [digit(1)]);
        assert_eq!(step.removes, removals(&[10, 11, 18, 19, 20], &[1]));
        // Step 6 cleared a cell off the line, which the reasoning never uses.
        assert_eq!(step.depends_on, [4]);
    }

    #[test]
    fn a_pattern_with_nothing_left_to_remove_is_not_a_step() {
        let mut board = board(FIRES);
        for (index, expected) in [1, 8, 9].into_iter().enumerate() {
            let step = find(&board).unwrap();
            assert_eq!(step.digits, [digit(expected)]);
            board.apply(&step, index);
        }
        assert_eq!(find(&board), None);
    }
}
