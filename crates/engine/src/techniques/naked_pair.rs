//! Naked pair: in one house, two cells can each hold only the same two digits.
//! Between them they use both up, so no other cell of the house can.
//!
//! Search order: houses in `House::ALL` order, then the first cell of the pair
//! ascending, then the second.

use crate::board::Board;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::house::House;
use crate::step::{Removal, Step, Technique};
use crate::techniques::members;

pub fn find(board: &Board) -> Option<Step> {
    House::ALL.into_iter().find_map(|house| find_in(board, house))
}

fn find_in(board: &Board, house: House) -> Option<Step> {
    let twos: Vec<Cell> =
        house.cells().into_iter().filter(|&cell| board.candidates(cell).len() == 2).collect();
    twos.iter().enumerate().find_map(|(position, &first)| {
        twos.iter()
            .skip(position + 1)
            .filter(|&&second| board.candidates(second) == board.candidates(first))
            .find_map(|&second| step(board, house, [first, second]))
    })
}

fn step(board: &Board, house: House, pair: [Cell; 2]) -> Option<Step> {
    let digits = board.candidates(pair[0]);
    let removes: Vec<Removal> = house
        .cells()
        .into_iter()
        .filter(|cell| !pair.contains(cell))
        .flat_map(|cell| {
            let lost = board.candidates(cell).intersection(digits);
            lost.iter().map(move |digit| Removal { cell, digit })
        })
        .collect();
    if removes.is_empty() {
        return None;
    }
    // The reasoning needs every other digit absent from the two cells.
    let absent = pair.into_iter().flat_map(|cell| {
        Digit::ALL
            .into_iter()
            .filter(move |&other| !digits.contains(other))
            .map(move |other| (cell, other))
    });
    Some(Step {
        technique: Technique::NakedPair,
        digits: digits.iter().collect(),
        pattern: members(board, &pair),
        base: vec![house],
        cover: vec![],
        removes,
        places: None,
        depends_on: board.causes(absent),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::techniques::testing::{board, clear, digit, members, removals};

    /// Cells 0 and 1 see 3 to 6 in their row and 7 to 9 in their box.
    const FIRES: &str =
        "003456000789000000000000000000000000000000000000000000000000000000000000000000000";

    /// The same without the 9: both cells can also take it.
    const QUIET: &str =
        "003456000780000000000000000000000000000000000000000000000000000000000000000000000";

    #[test]
    fn fires_when_two_cells_share_their_only_two_digits() {
        let expected = Step {
            technique: Technique::NakedPair,
            digits: vec![digit(1), digit(2)],
            pattern: members(&[(0, &[1, 2]), (1, &[1, 2])]),
            base: vec![House::row(0).unwrap()],
            cover: vec![],
            removes: removals(&[6, 7, 8], &[1, 2]),
            places: None,
            depends_on: vec![],
        };
        assert_eq!(find(&board(FIRES)), Some(expected));
    }

    #[test]
    fn stays_quiet_when_the_cells_have_a_third_digit() {
        assert_eq!(find(&board(QUIET)), None);
    }

    #[test]
    fn stays_quiet_when_only_one_of_the_cells_is_down_to_two() {
        let mut board = board(QUIET);
        clear(&mut board, 0, 9, 3);
        assert_eq!(find(&board), None);
    }

    #[test]
    fn depends_on_the_steps_that_cleared_the_third_digit() {
        let mut board = board(QUIET);
        clear(&mut board, 0, 9, 3);
        clear(&mut board, 6, 1, 4);
        clear(&mut board, 1, 9, 5);
        let step = find(&board).unwrap();
        assert_eq!(step.pattern, members(&[(0, &[1, 2]), (1, &[1, 2])]));
        let mut expected = removals(&[6], &[2]);
        expected.extend(removals(&[7, 8], &[1, 2]));
        assert_eq!(step.removes, expected);
        assert_eq!(step.depends_on, [3, 5]);
    }

    #[test]
    fn a_pair_with_nothing_left_to_remove_is_not_a_step() {
        let mut board = board(FIRES);
        let row = find(&board).unwrap();
        board.apply(&row, 0);
        // The row is done, but the same two cells are also a pair in box 0.
        let in_box = find(&board).unwrap();
        assert_eq!(in_box.base, [House::box_(0).unwrap()]);
        assert_eq!(in_box.removes, removals(&[18, 19, 20], &[1, 2]));
        board.apply(&in_box, 1);
        assert_eq!(find(&board), None);
    }
}
