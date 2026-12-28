use crate::board::Board;
use crate::grid::Grid;
use crate::step::{Step, Technique};
use crate::techniques::next_step;

/// The steps the ladder takes from a grid, and the board they leave.
#[derive(Clone, Debug)]
pub struct Path {
    pub steps: Vec<Step>,
    pub board: Board,
}

/// What a puzzle needs: whether the ladder solves it, and how often each
/// technique was used. There is no weighted score (design.md §4, Grader).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Grade {
    pub solved: bool,
    counts: [u32; Technique::LADDER.len()],
}

impl Grade {
    pub const fn count(&self, technique: Technique) -> u32 {
        self.counts[technique.rung()]
    }

    /// The hardest technique the path used, or nothing for an empty path.
    pub fn hardest(&self) -> Option<Technique> {
        Technique::LADDER.into_iter().rev().find(|&technique| self.count(technique) > 0)
    }

    /// Steps that are not singles.
    pub fn skill_steps(&self) -> u32 {
        Technique::LADDER
            .into_iter()
            .filter(|technique| !technique.is_single())
            .map(|technique| self.count(technique))
            .sum()
    }
}

/// Applies the earliest technique that finds a step, and repeats until the
/// grid is solved or no technique finds anything.
pub fn walk(grid: &Grid) -> Path {
    walk_until(grid, |_| false)
}

/// The same walk, stopped after the first step that `last` accepts.
pub(crate) fn walk_until(grid: &Grid, last: impl Fn(&Step) -> bool) -> Path {
    let mut board = Board::new(grid);
    let mut steps = Vec::new();
    while !board.is_solved() {
        let Some(step) = next_step(&board) else { break };
        board.apply(&step, steps.len());
        let done = last(&step);
        steps.push(step);
        if done {
            break;
        }
    }
    Path { steps, board }
}

pub fn grade(grid: &Grid) -> Grade {
    let path = walk(grid);
    let mut counts = [0; Technique::LADDER.len()];
    for step in &path.steps {
        counts[step.technique.rung()] += 1;
    }
    Grade { solved: path.board.is_solved(), counts }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A full grid with its first and last cells emptied: two hidden singles.
    const NEARLY_DONE: &str =
        "034678912672195348198342567859761423426853791713924856961537284287419635345286170";

    #[test]
    fn solves_a_grid_of_singles_and_counts_them() {
        let grid: Grid = NEARLY_DONE.parse().unwrap();
        let grade = grade(&grid);
        assert!(grade.solved);
        assert_eq!(grade.count(Technique::HiddenSingle), 2);
        assert_eq!(grade.hardest(), Some(Technique::HiddenSingle));
        assert_eq!(grade.skill_steps(), 0);
    }

    #[test]
    fn the_same_grid_always_gives_the_same_path() {
        let grid: Grid = NEARLY_DONE.parse().unwrap();
        assert_eq!(walk(&grid).steps, walk(&grid).steps);
    }

    #[test]
    fn an_empty_grid_is_stuck_with_no_steps() {
        let grade = grade(&Grid::EMPTY);
        assert!(!grade.solved);
        assert_eq!(grade.hardest(), None);
    }

    /// A bank puzzle rated 3.0, whose path uses a pair (id 00011fedd787).
    const PAIR_TIER: &str =
        "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

    #[test]
    fn counts_every_step_once_and_separates_singles_from_skill() {
        let grid: Grid = PAIR_TIER.parse().unwrap();
        let (grade, path) = (grade(&grid), walk(&grid));
        let total: u32 = Technique::LADDER.into_iter().map(|t| grade.count(t)).sum();
        assert_eq!(usize::try_from(total), Ok(path.steps.len()));
        let removing = path.steps.iter().filter(|step| step.places.is_none()).count();
        assert_eq!(usize::try_from(grade.skill_steps()), Ok(removing));
        assert_eq!(grade.hardest(), path.steps.iter().map(|step| step.technique).max());
    }
}
