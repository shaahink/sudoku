use std::collections::BTreeSet;

use crate::grade::walk_until;
use crate::grid::Grid;
use crate::step::Step;

/// What a hint can say about a board (design.md §4, Hint).
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HintOutcome {
    /// The next digit and the reasoning behind it. The last step places, the
    /// earlier ones only remove, and `depends_on` counts within this list.
    Chain(Vec<Step>),
    Solved,
    /// No technique the engine has leads to a digit.
    Stuck,
}

/// The next digit the ladder can place on a board of givens and correct
/// answers, with only the steps that digit needs.
///
/// It takes the grid and not a `Board`, so the reasoning always starts from
/// what is on her screen: a `Board` may carry removals she was never shown.
/// Whether the answers are right is the caller's business.
pub fn hint(grid: &Grid) -> HintOutcome {
    if grid.is_full() {
        return HintOutcome::Solved;
    }
    let steps = walk_until(grid, |step| step.places.is_some()).steps;
    match steps.last() {
        Some(last) if last.places.is_some() => HintOutcome::Chain(needed_by_last(&steps)),
        _ => HintOutcome::Stuck,
    }
}

/// The last step and everything it rests on, in order, renumbered so that
/// `depends_on` holds positions in the list returned.
fn needed_by_last(steps: &[Step]) -> Vec<Step> {
    let kept: Vec<usize> = ancestors_of_last(steps).into_iter().collect();
    kept.iter()
        .filter_map(|&index| steps.get(index))
        .map(|step| {
            let depends_on =
                step.depends_on.iter().filter_map(|cause| kept.binary_search(cause).ok()).collect();
            Step { depends_on, ..step.clone() }
        })
        .collect()
}

/// A step only depends on earlier ones, so one pass from the end finds them all.
fn ancestors_of_last(steps: &[Step]) -> BTreeSet<usize> {
    let mut needed: BTreeSet<usize> = steps.len().checked_sub(1).into_iter().collect();
    for (index, step) in steps.iter().enumerate().rev() {
        if needed.contains(&index) {
            needed.extend(&step.depends_on);
        }
    }
    needed
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cell::Cell;
    use crate::digit::Digit;
    use crate::step::{Placement, Technique};

    fn step(depends_on: &[usize], places: bool) -> Step {
        let placement = Placement { cell: Cell::new(0).unwrap(), digit: Digit::new(1).unwrap() };
        Step {
            technique: Technique::Pointing,
            digits: vec![],
            pattern: vec![],
            base: vec![],
            cover: vec![],
            removes: vec![],
            places: places.then_some(placement),
            depends_on: depends_on.to_vec(),
        }
    }

    #[test]
    fn keeps_what_the_last_step_rests_on_and_renumbers_it() {
        // 5 rests on 4 and 1; 4 rests on 2. Steps 0 and 3 lead nowhere.
        let walk = [
            step(&[], false),
            step(&[], false),
            step(&[], false),
            step(&[0], false),
            step(&[2], false),
            step(&[1, 4], true),
        ];
        let chain = needed_by_last(&walk);
        let links: Vec<&[usize]> = chain.iter().map(|step| step.depends_on.as_slice()).collect();
        assert_eq!(links, [&[][..], &[], &[1], &[0, 2]]);
        assert!(chain.last().unwrap().places.is_some());
    }

    #[test]
    fn a_full_grid_is_solved_and_an_empty_one_is_stuck() {
        let full =
            "534678912672195348198342567859761423426853791713924856961537284287419635345286179";
        assert_eq!(hint(&full.parse().unwrap()), HintOutcome::Solved);
        assert_eq!(hint(&Grid::EMPTY), HintOutcome::Stuck);
    }

    #[test]
    fn a_single_on_the_board_is_a_chain_of_one() {
        let nearly =
            "034678912672195348198342567859761423426853791713924856961537284287419635345286179";
        let HintOutcome::Chain(steps) = hint(&nearly.parse().unwrap()) else {
            panic!("expected a chain")
        };
        assert_eq!(steps.len(), 1);
        assert_eq!(steps[0].technique, Technique::HiddenSingle);
        assert_eq!(steps[0].places.unwrap().digit.get(), 5);
    }
}
