//! The invariant: on real puzzles, no step ever removes a cell's true digit or
//! places a wrong one (design.md §7, ladder step 2), and every step on a path
//! is what the design's table says it is.

use engine::{Board, Solutions, solve, walk};

use crate::support::{entitled, fault, pattern_holds, puzzles, solution_of};

#[test]
fn the_sample_is_whole() {
    assert_eq!(puzzles().count(), 400);
}

#[test]
fn every_sample_puzzle_has_exactly_one_solution() {
    for puzzle in puzzles() {
        let id = puzzle.id;
        assert!(matches!(solve(&puzzle.grid), Solutions::One(_)), "{id} has no single solution");
    }
}

#[test]
fn no_step_removes_a_true_digit_or_places_a_wrong_one() {
    for puzzle in puzzles() {
        let solution = solution_of(&puzzle);
        for (index, step) in walk(&puzzle.grid).steps.iter().enumerate() {
            if let Some(problem) = fault(step, &solution) {
                panic!("{}, step {index}: {problem}", puzzle.id);
            }
        }
    }
}

#[test]
fn a_solved_path_ends_on_the_solution() {
    let mut solved = 0;
    for puzzle in puzzles() {
        let path = walk(&puzzle.grid);
        if path.board.is_solved() {
            solved += 1;
            assert_eq!(*path.board.grid(), solution_of(&puzzle), "{}", puzzle.id);
        }
    }
    assert!(solved > 0, "no path finished, so nothing was checked");
}

#[test]
fn grading_twice_gives_the_same_path() {
    for puzzle in puzzles() {
        let (first, second) = (walk(&puzzle.grid), walk(&puzzle.grid));
        assert_eq!(first.steps, second.steps, "{}", puzzle.id);
    }
}

#[test]
fn every_step_has_its_pattern_and_removes_all_it_may_and_never_nothing() {
    for puzzle in puzzles() {
        let mut board = Board::new(&puzzle.grid);
        for (index, step) in walk(&puzzle.grid).steps.iter().enumerate() {
            let at = format!("{}, step {index}: {step:?}", puzzle.id);
            assert!(pattern_holds(&board, step), "no such pattern. {at}");
            assert!(step.places.is_some() == step.removes.is_empty(), "wrong effect. {at}");
            let removed: Vec<_> = step.removes.iter().map(|r| (r.cell, r.digit)).collect();
            assert_eq!(removed, entitled(&board, step), "{at}");
            for part in &step.pattern {
                assert_eq!(part.candidates, board.candidates(part.cell), "{at}");
            }
            assert!(step.depends_on.iter().all(|&cause| cause < index), "{at}");
            board.apply(step, index);
        }
    }
}
