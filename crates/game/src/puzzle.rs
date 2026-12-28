use std::fmt;

use engine::{Candidates, Cell, Grid, House};

/// A puzzle no game can be played on. The bank never holds one, so this is a
/// bug in the shell or a damaged bank file, never something that happens in play.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NewGameError {
    /// Some row, column or box of the solution does not hold all nine digits.
    SolutionNotValid,
    /// The given here is not the solution's digit.
    GivenDisagrees(Cell),
    /// Every cell is given, so there is no move that could win it.
    NothingToPlay,
}

impl fmt::Display for NewGameError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::SolutionNotValid => write!(f, "the solution is not a complete valid grid"),
            Self::GivenDisagrees(cell) => {
                write!(f, "the given at cell {} is not the solution's digit", cell.index())
            }
            Self::NothingToPlay => write!(f, "every cell is given"),
        }
    }
}

impl std::error::Error for NewGameError {}

/// Whether the puzzle has only this one solution is `bankgen`'s to prove: that
/// takes a solver, and the game never runs one.
pub fn check(givens: &Grid, solution: &Grid) -> Result<(), NewGameError> {
    if !House::ALL.into_iter().all(|house| holds_every_digit(solution, house)) {
        return Err(NewGameError::SolutionNotValid);
    }
    let disagrees = |&cell: &Cell| {
        let given = givens.get(cell);
        given.is_some() && given != solution.get(cell)
    };
    if let Some(cell) = Cell::all().find(disagrees) {
        return Err(NewGameError::GivenDisagrees(cell));
    }
    if givens.is_full() {
        return Err(NewGameError::NothingToPlay);
    }
    Ok(())
}

fn holds_every_digit(grid: &Grid, house: House) -> bool {
    let digits: Candidates = house.cells().into_iter().filter_map(|cell| grid.get(cell)).collect();
    digits == Candidates::ALL
}
