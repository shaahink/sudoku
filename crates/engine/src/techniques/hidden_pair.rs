//! Hidden pair: in one house, two digits can each go only in the same two
//! cells. Those cells must hold them, so they can hold nothing else.
//!
//! Search order: houses in `House::ALL` order, then the smaller digit of the
//! pair ascending, then the larger.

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
    let twos: Vec<(Digit, Vec<Cell>)> = Digit::ALL
        .into_iter()
        .map(|digit| (digit, board.spots(house, digit)))
        .filter(|(_, spots)| spots.len() == 2)
        .collect();
    twos.iter().enumerate().find_map(|(position, (first, cells))| {
        twos.iter()
            .skip(position + 1)
            .filter(|(_, others)| others == cells)
            .find_map(|&(second, _)| step(board, house, [*first, second], cells))
    })
}

fn step(board: &Board, house: House, pair: [Digit; 2], cells: &[Cell]) -> Option<Step> {
    let kept = pair.into_iter().collect();
    let removes: Vec<Removal> = cells
        .iter()
        .flat_map(|&cell| {
            let lost = board.candidates(cell).difference(kept);
            lost.iter().map(move |digit| Removal { cell, digit })
        })
        .collect();
    if removes.is_empty() {
        return None;
    }
    // The reasoning needs both digits absent from the house's other cells.
    let absent = house
        .cells()
        .into_iter()
        .filter(|cell| !cells.contains(cell))
        .flat_map(|cell| pair.into_iter().map(move |digit| (cell, digit)));
    Some(Step {
        technique: Technique::HiddenPair,
        digits: pair.to_vec(),
        pattern: members(board, cells),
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

    /// The 1s and 2s in boxes 1 and 2 and the 9 in cell 2 leave cells 0 and 1
    /// as the only places in row 0 for a 1 or a 2.
    const FIRES: &str =
        "009000000000120000000000120000000000000000000000000000000000000000000000000000000";

    /// The same with cell 2 empty: it can take a 1 or a 2 as well.
    const QUIET: &str =
        "000000000000120000000000120000000000000000000000000000000000000000000000000000000";

    #[test]
    fn fires_when_two_digits_share_their_only_two_cells() {
        let open: &[u8] = &[1, 2, 3, 4, 5, 6, 7, 8];
        let expected = Step {
            technique: Technique::HiddenPair,
            digits: vec![digit(1), digit(2)],
            pattern: members(&[(0, open), (1, open)]),
            base: vec![House::row(0).unwrap()],
            cover: vec![],
            removes: removals(&[0, 1], &[3, 4, 5, 6, 7, 8]),
            places: None,
            depends_on: vec![],
        };
        assert_eq!(find(&board(FIRES)), Some(expected));
    }

    #[test]
    fn stays_quiet_when_the_digits_have_a_third_cell() {
        assert_eq!(find(&board(QUIET)), None);
    }

    #[test]
    fn stays_quiet_when_only_one_digit_is_down_to_two_cells() {
        let mut board = board(QUIET);
        clear(&mut board, 2, 1, 3);
        assert_eq!(find(&board), None);
    }

    #[test]
    fn depends_on_the_steps_that_cleared_the_third_cell() {
        let mut board = board(QUIET);
        clear(&mut board, 2, 1, 3);
        clear(&mut board, 0, 5, 4);
        clear(&mut board, 2, 2, 5);
        let step = find(&board).unwrap();
        assert_eq!(step.digits, [digit(1), digit(2)]);
        let mut expected = removals(&[0], &[3, 4, 6, 7, 8, 9]);
        expected.extend(removals(&[1], &[3, 4, 5, 6, 7, 8, 9]));
        assert_eq!(step.removes, expected);
        assert_eq!(step.depends_on, [3, 5]);
    }

    #[test]
    fn a_pair_with_nothing_left_to_remove_is_not_a_step() {
        let mut board = board(FIRES);
        let step = find(&board).unwrap();
        board.apply(&step, 0);
        // Box 0 holds the same pair in the same cells, already cleared.
        assert_eq!(find(&board), None);
    }
}
