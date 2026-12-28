//! Pointing: in one box, a digit's cells all lie in one row or column, so the
//! digit can be removed from the rest of that line.
//!
//! Search order: boxes ascending, digits ascending.

use crate::board::Board;
use crate::house::House;
use crate::step::{Step, Technique};
use crate::techniques::locked;

pub fn find(board: &Board) -> Option<Step> {
    let boxes = House::ALL.into_iter().filter(|house| !house.is_line());
    locked::find(board, Technique::Pointing, boxes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::techniques::testing::{board, clear, digit, members, removals};

    /// Box 0 is full below its top row, so its 1 is in row 0.
    const FIRES: &str =
        "000000000234000000567000000000000000000000000000000000000000000000000000000000000";

    /// The same with cell 9 empty: the box's 1 can also go there.
    const QUIET: &str =
        "000000000034000000567000000000000000000000000000000000000000000000000000000000000";

    #[test]
    fn fires_when_a_boxs_digit_is_confined_to_one_row() {
        let expected = Step {
            technique: Technique::Pointing,
            digits: vec![digit(1)],
            pattern: members(&[(0, &[1, 8, 9]), (1, &[1, 8, 9]), (2, &[1, 8, 9])]),
            base: vec![House::box_(0).unwrap()],
            cover: vec![House::row(0).unwrap()],
            removes: removals(&[3, 4, 5, 6, 7, 8], &[1]),
            places: None,
            depends_on: vec![],
        };
        assert_eq!(find(&board(FIRES)), Some(expected));
    }

    #[test]
    fn fires_down_a_column_too() {
        let turned =
            "025000000036000000047000000000000000000000000000000000000000000000000000000000000";
        let step = find(&board(turned)).unwrap();
        assert_eq!(step.cover, [House::column(0).unwrap()]);
        assert_eq!(step.removes, removals(&[27, 36, 45, 54, 63, 72], &[1]));
    }

    #[test]
    fn stays_quiet_when_the_digit_has_a_cell_off_the_line() {
        assert_eq!(find(&board(QUIET)), None);
    }

    #[test]
    fn depends_on_the_step_that_cleared_the_cell_off_the_line() {
        let mut board = board(QUIET);
        clear(&mut board, 9, 1, 4);
        clear(&mut board, 5, 1, 6);
        let step = find(&board).unwrap();
        assert_eq!(step.digits, [digit(1)]);
        assert_eq!(step.removes, removals(&[3, 4, 6, 7, 8], &[1]));
        // Step 6 cleared a cell outside the box, which the reasoning never uses.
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
