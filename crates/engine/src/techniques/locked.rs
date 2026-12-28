//! What pointing and claiming share. They are one piece of reasoning read in
//! two directions: a digit's cells in one house (`base`) all lie in a second
//! house (`cover`), so the digit goes in the overlap and nowhere else in the
//! cover. They stay two techniques because she is told them in different words.

use crate::board::Board;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::house::House;
use crate::step::{Removal, Step, Technique};
use crate::techniques::members;

/// The first step over the given base houses, digits ascending in each.
pub fn find(
    board: &Board,
    technique: Technique,
    bases: impl IntoIterator<Item = House>,
) -> Option<Step> {
    bases.into_iter().find_map(|base| {
        Digit::ALL.into_iter().find_map(|digit| find_in(board, technique, base, digit))
    })
}

fn find_in(board: &Board, technique: Technique, base: House, digit: Digit) -> Option<Step> {
    let spots = board.spots(base, digit);
    // One cell left is a single, which the ladder tries first.
    if spots.len() < 2 {
        return None;
    }
    let cover = cover_of(base, &spots)?;
    let removes: Vec<Removal> = board
        .spots(cover, digit)
        .into_iter()
        .filter(|&cell| !base.contains(cell))
        .map(|cell| Removal { cell, digit })
        .collect();
    if removes.is_empty() {
        return None;
    }
    // The reasoning needs the digit absent from the rest of the base house.
    let absent = base.cells().into_iter().filter(|cell| !spots.contains(cell));
    Some(Step {
        technique,
        digits: vec![digit],
        pattern: members(board, &spots),
        base: vec![base],
        cover: vec![cover],
        removes,
        places: None,
        depends_on: board.causes(absent.map(|cell| (cell, digit))),
    })
}

/// The house that holds every spot: a line when the base is a box, and the box
/// when it is a line. Two cells of a box share at most one line.
fn cover_of(base: House, spots: &[Cell]) -> Option<House> {
    House::of(*spots.first()?)
        .into_iter()
        .filter(|house| house.is_line() != base.is_line())
        .find(|house| spots.iter().all(|&cell| house.contains(cell)))
}
