//! The invariant: on real puzzles, no step ever removes a cell's true digit or
//! places a wrong one. It is checked against the brute-force solution, so it
//! does not depend on the techniques being right (design.md §7, ladder step 2).

use engine::{Grid, Solutions, Step, solve, walk};

/// 400 puzzles from the public bank: 100 each at ratings 3.0 and 3.4, and 50
/// each at 3.2, 3.6, 3.8 and 4.2. One per line: id, givens, published rating.
const SAMPLE: &str = include_str!("data/bank-sample.txt");

fn puzzles() -> impl Iterator<Item = (&'static str, Grid)> {
    SAMPLE.lines().filter_map(|line| {
        let mut parts = line.split_whitespace();
        let id = parts.next()?;
        let grid = parts.next()?.parse().ok()?;
        Some((id, grid))
    })
}

/// What the step gets wrong, in words, or nothing when it is sound.
fn fault(step: &Step, solution: &Grid) -> Option<String> {
    let lost =
        step.removes.iter().find(|removal| solution.get(removal.cell) == Some(removal.digit));
    if let Some(removal) = lost {
        return Some(format!("{:?} removes the true digit at {:?}", step.technique, removal.cell));
    }
    let placement = step.places?;
    (solution.get(placement.cell) != Some(placement.digit))
        .then(|| format!("{:?} places a wrong digit at {:?}", step.technique, placement.cell))
}

#[test]
fn the_sample_is_whole() {
    assert_eq!(puzzles().count(), 400);
}

#[test]
fn every_sample_puzzle_has_exactly_one_solution() {
    for (id, grid) in puzzles() {
        assert!(matches!(solve(&grid), Solutions::One(_)), "{id} does not have one solution");
    }
}

#[test]
fn no_step_removes_a_true_digit_or_places_a_wrong_one() {
    for (id, grid) in puzzles() {
        let Solutions::One(solution) = solve(&grid) else { panic!("{id} has no single solution") };
        for (index, step) in walk(&grid).steps.iter().enumerate() {
            if let Some(problem) = fault(step, &solution) {
                panic!("{id}, step {index}: {problem}");
            }
        }
    }
}

#[test]
fn a_solved_path_ends_on_the_solution() {
    for (id, grid) in puzzles() {
        let path = walk(&grid);
        if path.board.is_solved() {
            assert_eq!(solve(&grid), Solutions::One(*path.board.grid()), "{id}");
        }
    }
}
