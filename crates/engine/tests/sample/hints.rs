//! Hints on live boards taken along each sample puzzle's walk (design.md §7,
//! ladder step 3).

use engine::{Board, Grid, HintOutcome, Step, hint, walk};

use crate::support::{fault, pattern_holds, puzzles, solution_of};

/// Live boards along the walk: the givens, every tenth digit after them, and
/// each point where the walk had to reason before it could place the next one.
/// Only digits are kept, because that is all a live board has: what the walk
/// had removed by then has to be found again.
fn live_boards(grid: &Grid) -> Vec<Grid> {
    let mut live = *grid;
    let mut boards = vec![live];
    let (mut placed, mut reasoned) = (0, false);
    for step in walk(grid).steps {
        let Some(placement) = step.places else {
            reasoned = true;
            continue;
        };
        if reasoned || placed % 10 == 9 {
            boards.push(live);
        }
        live.set(placement.cell, Some(placement.digit));
        placed += 1;
        reasoned = false;
    }
    boards
}

/// Runs a check over every chain the sample gives, and says how many there were
/// and how many had more than one step.
fn each_chain(check: impl Fn(&str, &Grid, &[Step], &Grid)) -> (usize, usize) {
    let (mut chains, mut long) = (0, 0);
    for puzzle in puzzles() {
        let solution = solution_of(&puzzle);
        for live in live_boards(&puzzle.grid) {
            let HintOutcome::Chain(steps) = hint(&live) else { continue };
            chains += 1;
            long += usize::from(steps.len() > 1);
            check(&format!("{} at {live}", puzzle.id), &live, &steps, &solution);
        }
    }
    (chains, long)
}

#[test]
fn a_chain_ends_in_a_correct_digit_and_only_removes_before_that() {
    let (chains, long) = each_chain(|at, live, steps, solution| {
        let (last, earlier) = steps.split_last().unwrap();
        let placement = last.places.unwrap();
        assert_eq!(live.get(placement.cell), None, "{at}");
        assert_eq!(solution.get(placement.cell), Some(placement.digit), "{at}");
        assert!(last.removes.is_empty(), "{at}");
        for step in earlier {
            assert!(step.places.is_none() && !step.removes.is_empty(), "{at}");
            assert_eq!(fault(step, solution), None, "{at}");
        }
    });
    // Enough of both kinds that the checks above mean something.
    assert!(chains > 1500 && long > 300, "{chains} chains, {long} longer than one step");
}

#[test]
fn a_chain_is_enough_on_its_own() {
    each_chain(|at, live, steps, _| {
        let mut board = Board::new(live);
        for (index, step) in steps.iter().enumerate() {
            assert!(pattern_holds(&board, step), "step {index} of {at}");
            board.apply(step, index);
        }
    });
}

#[test]
fn a_chain_holds_nothing_its_last_step_does_not_need() {
    each_chain(|at, _, steps, _| {
        for (index, step) in steps.iter().enumerate() {
            assert!(step.depends_on.iter().all(|&cause| cause < index), "step {index} of {at}");
            let used = steps.iter().any(|later| later.depends_on.contains(&index));
            assert!(used || index + 1 == steps.len(), "step {index} of {at} leads nowhere");
        }
    });
}

#[test]
fn a_solved_board_says_so() {
    for puzzle in puzzles() {
        assert_eq!(hint(&solution_of(&puzzle)), HintOutcome::Solved, "{}", puzzle.id);
    }
}

/// Following hints one digit at a time gets exactly as far as the grader does,
/// so a puzzle the bank ships can never leave her with "stuck".
#[test]
fn hints_alone_go_as_far_as_the_grader() {
    for puzzle in puzzles() {
        let mut live = puzzle.grid;
        let end = loop {
            match hint(&live) {
                HintOutcome::Chain(steps) => {
                    let placement = steps.last().and_then(|step| step.places).unwrap();
                    live.set(placement.cell, Some(placement.digit));
                }
                end => break end,
            }
        };
        let path = walk(&puzzle.grid);
        assert_eq!(live, *path.board.grid(), "{}", puzzle.id);
        let expected =
            if path.board.is_solved() { HintOutcome::Solved } else { HintOutcome::Stuck };
        assert_eq!(end, expected, "{}", puzzle.id);
    }
}
