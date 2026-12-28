use crate::candidates::Candidates;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::grid::Grid;
use crate::house::{House, peers};
use crate::step::Step;

/// A grid being solved: the digits placed so far, the candidates of each empty
/// cell, and for every candidate a technique removed, which step removed it.
///
/// A removed candidate stays removed. Placing a digit clears it from the
/// cell's peers as plain bookkeeping, not as a step, and nothing is ever
/// recomputed (design.md §4, Rules).
#[derive(Clone, Debug)]
pub struct Board {
    grid: Grid,
    candidates: [Candidates; 81],
    removed_by: [[Option<usize>; 9]; 81],
}

impl Board {
    pub fn new(grid: &Grid) -> Self {
        let mut board =
            Self { grid: *grid, candidates: [Candidates::EMPTY; 81], removed_by: [[None; 9]; 81] };
        for cell in Cell::all().filter(|&cell| grid.get(cell).is_none()) {
            let seen: Candidates =
                peers(cell).into_iter().filter_map(|peer| grid.get(peer)).collect();
            board.candidates[cell.index()] = Candidates::ALL.difference(seen);
        }
        board
    }

    pub const fn grid(&self) -> &Grid {
        &self.grid
    }

    pub const fn value(&self, cell: Cell) -> Option<Digit> {
        self.grid.get(cell)
    }

    /// Empty for a cell that holds a digit.
    pub const fn candidates(&self, cell: Cell) -> Candidates {
        self.candidates[cell.index()]
    }

    /// The cells of a house that can still hold a digit, ascending.
    pub fn spots(&self, house: House, digit: Digit) -> Vec<Cell> {
        house.cells().into_iter().filter(|&cell| self.candidates(cell).contains(digit)).collect()
    }

    pub fn is_solved(&self) -> bool {
        self.grid.is_full()
    }

    /// The step that removed this candidate, if a technique did. `None` when
    /// the candidate is still there, or when a digit on the board rules it out.
    pub const fn removed_by(&self, cell: Cell, digit: Digit) -> Option<usize> {
        self.removed_by[cell.index()][(digit.get() - 1) as usize]
    }

    /// The earlier steps a pattern relies on: every step that removed one of
    /// the listed candidates. Ascending, each once. Absences caused by a digit
    /// on the board are visible to her and are not dependencies.
    pub fn causes(&self, absences: impl IntoIterator<Item = (Cell, Digit)>) -> Vec<usize> {
        let mut steps: Vec<usize> =
            absences.into_iter().filter_map(|(cell, digit)| self.removed_by(cell, digit)).collect();
        steps.sort_unstable();
        steps.dedup();
        steps
    }

    /// Carries out a step. `index` is its position in the path, recorded
    /// against each candidate it removes.
    pub fn apply(&mut self, step: &Step, index: usize) {
        for removal in &step.removes {
            let set = &mut self.candidates[removal.cell.index()];
            if set.contains(removal.digit) {
                *set = set.without(removal.digit);
                self.removed_by[removal.cell.index()][(removal.digit.get() - 1) as usize] =
                    Some(index);
            }
        }
        if let Some(placement) = step.places {
            self.place(placement.cell, placement.digit);
        }
    }

    /// Puts a digit in a cell and clears it from the candidates of its peers.
    /// The absences this makes are visible on the board from now on, so a step
    /// that removed one of them earlier is no longer what they rest on.
    pub fn place(&mut self, cell: Cell, digit: Digit) {
        self.grid.set(cell, Some(digit));
        self.candidates[cell.index()] = Candidates::EMPTY;
        self.removed_by[cell.index()] = [None; 9];
        for peer in peers(cell) {
            let set = &mut self.candidates[peer.index()];
            *set = set.without(digit);
            self.removed_by[peer.index()][(digit.get() - 1) as usize] = None;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::step::{Removal, Technique};

    const TEXT: &str =
        "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

    fn cell(index: u8) -> Cell {
        Cell::new(index).unwrap()
    }

    fn digit(value: u8) -> Digit {
        Digit::new(value).unwrap()
    }

    fn removal_step(at: Cell, what: Digit) -> Step {
        Step {
            technique: Technique::Pointing,
            digits: vec![what],
            pattern: vec![],
            base: vec![],
            cover: vec![],
            removes: vec![Removal { cell: at, digit: what }],
            places: None,
            depends_on: vec![],
        }
    }

    #[test]
    fn starts_with_every_digit_its_peers_do_not_hold() {
        let board = Board::new(&TEXT.parse().unwrap());
        let found: Vec<u8> = board.candidates(cell(0)).iter().map(Digit::get).collect();
        assert_eq!(found, [2, 3, 7, 8, 9]);
        assert!(board.candidates(cell(4)).is_empty());
    }

    #[test]
    fn placing_clears_the_digit_from_peers_without_recording_a_step() {
        let mut board = Board::new(&TEXT.parse().unwrap());
        board.place(cell(0), digit(7));
        assert_eq!(board.value(cell(0)), Some(digit(7)));
        assert!(!board.candidates(cell(1)).contains(digit(7)));
        assert_eq!(board.removed_by(cell(1), digit(7)), None);
    }

    #[test]
    fn a_removal_is_recorded_against_its_step_and_stays_removed() {
        let mut board = Board::new(&TEXT.parse().unwrap());
        board.apply(&removal_step(cell(0), digit(2)), 5);
        assert!(!board.candidates(cell(0)).contains(digit(2)));
        assert_eq!(board.removed_by(cell(0), digit(2)), Some(5));
        assert_eq!(board.causes([(cell(0), digit(2)), (cell(0), digit(3))]), [5]);
    }

    #[test]
    fn a_digit_on_the_board_takes_over_from_the_step_that_removed_the_candidate() {
        let mut board = Board::new(&TEXT.parse().unwrap());
        board.apply(&removal_step(cell(0), digit(2)), 5);
        board.apply(&removal_step(cell(1), digit(7)), 6);
        board.apply(&removal_step(cell(1), digit(8)), 7);
        board.place(cell(0), digit(7));
        // Cell 0 is filled, and cell 1 now sees the 7. Only the 8 rests on a step.
        let absences =
            [(cell(0), digit(2)), (cell(1), digit(7)), (cell(1), digit(8)), (cell(2), digit(7))];
        assert_eq!(board.causes(absences), [7]);
    }

    #[test]
    fn lists_the_cells_of_a_house_that_can_hold_a_digit() {
        let mut board = Board::new(&TEXT.parse().unwrap());
        let row = House::row(0).unwrap();
        let before = board.spots(row, digit(2));
        assert_eq!(before, [cell(0), cell(1), cell(2), cell(6), cell(7), cell(8)]);
        board.apply(&removal_step(cell(1), digit(2)), 0);
        assert_eq!(board.spots(row, digit(2)), [cell(0), cell(2), cell(6), cell(7), cell(8)]);
    }

    #[test]
    fn removing_an_absent_candidate_records_nothing() {
        let mut board = Board::new(&TEXT.parse().unwrap());
        board.apply(&removal_step(cell(0), digit(5)), 2);
        assert_eq!(board.removed_by(cell(0), digit(5)), None);
    }
}
