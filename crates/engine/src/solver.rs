//! Brute force. It knows nothing of the techniques, so it is the oracle they
//! are checked against, and it is how `bankgen` proves a puzzle has exactly one
//! solution. The game never calls it: a hint works from the solution the game
//! already holds (design.md §4, "No solver in a hint").

use crate::candidates::Candidates;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::grid::Grid;

/// How many ways a grid can be completed, counted no further than two.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Solutions {
    None,
    One(Grid),
    Many,
}

pub fn solve(grid: &Grid) -> Solutions {
    let Some(mut search) = Search::start(grid) else { return Solutions::None };
    search.run();
    match (search.found, search.first) {
        (0, _) | (_, None) => Solutions::None,
        (1, Some(solution)) => Solutions::One(solution),
        _ => Solutions::Many,
    }
}

struct Search {
    grid: Grid,
    rows: [Candidates; 9],
    columns: [Candidates; 9],
    boxes: [Candidates; 9],
    found: u8,
    first: Option<Grid>,
}

impl Search {
    /// Nothing when two givens already clash.
    fn start(grid: &Grid) -> Option<Self> {
        let mut search = Self {
            grid: Grid::EMPTY,
            rows: [Candidates::EMPTY; 9],
            columns: [Candidates::EMPTY; 9],
            boxes: [Candidates::EMPTY; 9],
            found: 0,
            first: None,
        };
        for cell in Cell::all() {
            let Some(digit) = grid.get(cell) else { continue };
            if !search.options(cell).contains(digit) {
                return None;
            }
            search.put(cell, digit);
        }
        Some(search)
    }

    fn options(&self, cell: Cell) -> Candidates {
        let used = self.rows[usize::from(cell.row())]
            .union(self.columns[usize::from(cell.column())])
            .union(self.boxes[usize::from(cell.box_index())]);
        Candidates::ALL.difference(used)
    }

    fn put(&mut self, cell: Cell, digit: Digit) {
        self.grid.set(cell, Some(digit));
        self.mark(cell, |set| set.with(digit));
    }

    fn take(&mut self, cell: Cell, digit: Digit) {
        self.grid.set(cell, None);
        self.mark(cell, |set| set.without(digit));
    }

    fn mark(&mut self, cell: Cell, change: impl Fn(Candidates) -> Candidates) {
        let (row, column, box_index) =
            (usize::from(cell.row()), usize::from(cell.column()), usize::from(cell.box_index()));
        self.rows[row] = change(self.rows[row]);
        self.columns[column] = change(self.columns[column]);
        self.boxes[box_index] = change(self.boxes[box_index]);
    }

    /// The empty cell with the fewest options, which keeps the search narrow.
    fn tightest(&self) -> Option<(Cell, Candidates)> {
        Cell::all()
            .filter(|&cell| self.grid.get(cell).is_none())
            .map(|cell| (cell, self.options(cell)))
            .min_by_key(|(_, options)| options.len())
    }

    fn run(&mut self) {
        let Some((cell, options)) = self.tightest() else {
            self.found += 1;
            self.first.get_or_insert(self.grid);
            return;
        };
        for digit in options.iter() {
            self.put(cell, digit);
            self.run();
            self.take(cell, digit);
            if self.found >= 2 {
                return;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PUZZLE: &str =
        "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

    #[test]
    fn finds_the_one_solution_of_a_bank_puzzle() {
        let grid: Grid = PUZZLE.parse().unwrap();
        let Solutions::One(solution) = solve(&grid) else { panic!("expected one solution") };
        assert!(solution.is_full());
        for cell in Cell::all() {
            if let Some(given) = grid.get(cell) {
                assert_eq!(solution.get(cell), Some(given));
            }
        }
        assert_eq!(solve(&solution), Solutions::One(solution));
    }

    #[test]
    fn stops_counting_at_two() {
        assert_eq!(solve(&Grid::EMPTY), Solutions::Many);
    }

    #[test]
    fn reports_none_when_givens_clash() {
        let clash = PUZZLE.replacen("000050000", "500050000", 1);
        assert_eq!(solve(&clash.parse().unwrap()), Solutions::None);
    }

    #[test]
    fn reports_none_when_a_cell_has_no_option_left() {
        // Row 0 holds 1 to 8, and column 8 already has the 9 its last cell needs.
        let dead =
            "123456780000000009000000000000000000000000000000000000000000000000000000000000000";
        assert_eq!(solve(&dead.parse().unwrap()), Solutions::None);
    }
}
