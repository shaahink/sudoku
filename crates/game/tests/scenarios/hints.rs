//! The hint command (design.md §5, "Hints").

use std::collections::BTreeMap;

use crate::support::{CHECKED, Modes, Script, UNCHECKED, cell, empties, right, wrong};
use engine::{Candidates, Digit, Grid, HintOutcome, Step, Technique, peers};
use game::{Action, Hint, Phase, State, load};

/// Test puzzles from the public bank, one per line: id, givens, rating.
const SAMPLE: &str = include_str!("../../../engine/tests/data/bank-sample.txt");

/// A rating-3.2 puzzle that needs a technique the engine does not have yet.
const STUCK_ID: &str = "000c22a8c15a";

fn sample_givens() -> impl Iterator<Item = (&'static str, &'static str)> {
    SAMPLE.lines().map(|line| {
        let mut parts = line.split_whitespace();
        (parts.next().unwrap(), parts.next().unwrap())
    })
}

fn chain(state: &State) -> &[Step] {
    match &state.hint {
        Some(Hint::Chain { steps }) => steps,
        other => panic!("expected a chain, found {other:?}"),
    }
}

/// The cell and the digit a chain ends in, checked against the solution.
fn placement(state: &State) -> (u8, u8) {
    let placed = chain(state).last().unwrap().places.unwrap();
    assert_eq!(state.solution.get(placed.cell), Some(placed.digit));
    (placed.cell.into(), placed.digit.get())
}

/// The first position of the sample where hints get no further.
fn stuck() -> Script {
    let (_, givens) = sample_givens().find(|(id, _)| *id == STUCK_ID).unwrap();
    let (script, _) = follow_hints(givens, |_| {});
    assert_eq!(script.state.hint, Some(Hint::Stuck));
    script
}

/// Asks for a hint, enters its digit, and repeats until the game is won or the
/// engine is stuck. Returns the game and how many chains there were.
fn follow_hints(givens: &str, mut visit: impl FnMut(&State)) -> (Script, usize) {
    let mut script = Script::new_game_on(givens, CHECKED);
    let mut chains = 0;
    loop {
        script = script.with_all_hints_left().hint();
        if script.state.hint == Some(Hint::Stuck) {
            return (script, chains);
        }
        visit(&script.state);
        chains += 1;
        assert!(chains <= 81, "the hints go round in circles");
        let (at, value) = placement(&script.state);
        script = script.select(at).answer(value);
        assert_eq!(script.state.mistakes, 0);
        if script.state.phase == Phase::Won {
            return (script, chains);
        }
    }
}

#[test]
fn a_chain_is_shown_and_counted() {
    for modes in [CHECKED, UNCHECKED] {
        let script = Script::new_game(modes).hint();
        assert_eq!(script.state.hints_used, 1);
        assert!(script.state.answers.filled() == 0, "a hint never fills a cell");
        placement(&script.state);
    }
}

#[test]
fn refused_when_hints_are_off() {
    for mistakes_on in [true, false] {
        let script = Script::new_game(Modes { mistakes_on, ..Modes::default() });
        assert_eq!(script.clone().hint().state, script.state);
    }
}

#[test]
fn a_fourth_hint_is_refused() {
    let mut script = Script::new_game(CHECKED);
    for used in 1..=3 {
        script = script.hint();
        assert_eq!(script.state.hints_used, used);
        let (at, value) = placement(&script.state);
        script = script.select(at).answer(value);
    }
    assert_eq!(script.clone().hint().state, script.state);
    assert_eq!(script.state.hint, None);
}

#[test]
fn refused_outside_play() {
    for phase in [Phase::None, Phase::Paused, Phase::Won, Phase::Lost] {
        let script = Script::in_phase(phase);
        assert_eq!(script.clone().hint().state, script.state, "{phase:?}");
    }
}

#[test]
fn asking_again_while_the_chain_is_on_show_costs_nothing() {
    let once = Script::new_game(CHECKED).hint();
    assert_eq!(once.clone().hint().hint().state, once.state);
    let after_dismissing = once.clone().send(Action::DismissHint).hint();
    assert_eq!(after_dismissing.state, State { hints_used: 2, ..once.state });
}

#[test]
fn stuck_is_shown_and_uses_nothing() {
    let script = stuck();
    assert_eq!((script.state.phase, script.state.hints_used), (Phase::Playing, 0));
}

/// Play cannot reach this: the last right answer wins. The state is made by hand.
#[test]
fn already_solved_uses_nothing() {
    let mut script = Script::new_game(CHECKED);
    for index in empties() {
        let digit = Digit::new(right(index));
        script.state.answers.set(cell(index), digit);
    }
    let script = script.hint();
    assert_eq!((script.state.hint, script.state.hints_used), (Some(Hint::Solved), 0));
}

#[test]
fn with_mistakes_off_a_wrong_answer_says_only_that_the_board_is_wrong() {
    let broken = Script::new_game(UNCHECKED).solve(&[0, 1]).select(2).answer(wrong(2, 0));
    let asked = broken.clone().hint();
    let expected = State { hint: Some(Hint::BoardWrong), ..broken.state };
    assert_eq!(asked.state, expected, "nothing else changes, the count included");
    let json = serde_json::to_string(&asked.state.hint).unwrap();
    assert_eq!(json, r#"{"kind":"boardWrong"}"#, "it carries no location");
    // Once it is put right, asking again gives a hint.
    let mended = asked.answer(right(2)).hint();
    assert_eq!(mended.state.hints_used, 1);
    placement(&mended.state);
}

#[test]
fn with_mistakes_on_a_red_digit_is_an_empty_cell_to_the_hint() {
    let clean = Script::new_game(CHECKED).hint();
    for index in empties() {
        for nth in [0, 4] {
            let red = Script::new_game(CHECKED).select(index).answer(wrong(index, nth)).hint();
            assert_eq!(red.state.hint, clean.state.hint, "cell {index}");
            assert_eq!(red.state.hints_used, 1);
            assert_eq!(red.answer_at(index), Some(wrong(index, nth)), "it stays on the board");
        }
    }
}

#[test]
fn a_hint_uses_her_right_answers() {
    let (at, value) = placement(&Script::new_game(CHECKED).hint().state);
    let next = Script::new_game(CHECKED).select(at).answer(value).hint();
    assert_ne!(placement(&next.state).0, at);
}

#[test]
fn every_outcome_survives_a_save_and_load() {
    let wrong_board = Script::new_game(UNCHECKED).select(0).answer(wrong(0, 0)).hint();
    let selected = Script::new_game(CHECKED).select(5).hint().select(9);
    let paused = selected.clone().send(Action::Pause);
    for script in [selected, paused, stuck(), wrong_board] {
        assert!(script.state.hint.is_some());
        let loaded = load(Some(&serde_json::to_string(&script.state).unwrap()));
        assert_eq!((loaded.problem, loaded.state), (None, script.state));
    }
}

#[test]
fn a_change_to_the_board_or_a_dismissal_clears_it() {
    // Cell 0 is open, cell 1 holds a red digit, cell 2 a note.
    let start = Script::new_game(CHECKED).select(2).note(4).select(1).answer(wrong(1, 0)).hint();
    let shown = start.state.hint.clone();
    assert!(shown.is_some());
    let cleared = [
        ("right answer", start.clone().select(0).answer(right(0))),
        ("wrong answer", start.clone().select(0).answer(wrong(0, 0))),
        ("note", start.clone().select(0).note(1)),
        ("note taken out", start.clone().select(2).note(4)),
        ("erase", start.clone().select(1).erase()),
        ("undo", start.clone().undo()),
        ("dismiss", start.clone().send(Action::DismissHint)),
        ("restart", start.clone().send(Action::Restart)),
    ];
    for (name, script) in cleared {
        assert_eq!(script.state.hint, None, "{name}");
    }
    let kept = [
        ("select", start.clone().select(40)),
        ("notes mode", start.clone().send(Action::ToggleNotesMode)),
        ("pause and resume", start.clone().send(Action::Pause).send(Action::Resume)),
        ("a refused erase on a given", start.clone().select(4).erase()),
    ];
    for (name, script) in kept {
        assert_eq!(script.state.hint, shown, "{name}");
    }
}

#[test]
fn following_hints_plays_a_puzzle_from_start_to_finish() {
    let mut won = 0;
    for (_, givens) in sample_givens().step_by(8) {
        let empty = givens.matches('0').count();
        // `placement` checks each hint against the solution.
        let (script, chains) = follow_hints(givens, |_| {});
        if script.state.phase == Phase::Won {
            assert_eq!(chains, empty);
            won += 1;
        }
    }
    assert!(won >= 20, "only {won} puzzles were played to the end");
}

/// The digits she can see are still possible: not in the cell's row, column or
/// box, and not removed by an earlier step of this hint.
fn visible(state: &State, earlier: &[Step], at: engine::Cell) -> Candidates {
    let on_board = |peer| state.givens.get(peer).or_else(|| state.answers.get(peer));
    let seen: Candidates = peers(at).into_iter().filter_map(on_board).collect();
    let removed: Candidates = earlier
        .iter()
        .flat_map(|step| &step.removes)
        .filter(|removal| removal.cell == at)
        .map(|removal| removal.digit)
        .collect();
    Candidates::ALL.difference(seen).difference(removed)
}

fn check_candidates(state: &State, earlier: &[Step], step: &Step) {
    let digits: Candidates = step.digits.iter().copied().collect();
    // The words "can only hold" must be true of what is drawn.
    let only_these = matches!(step.technique, Technique::NakedSingle | Technique::NakedPair);
    for part in &step.pattern {
        assert_eq!(part.candidates, visible(state, earlier, part.cell), "{step:?}");
        assert!(!only_these || part.candidates == digits, "{step:?}");
    }
}

#[test]
fn a_cited_cell_shows_only_absences_the_board_or_the_chain_explains() {
    let mut differs_from_the_engine = 0;
    for (_, givens) in sample_givens().step_by(3) {
        follow_hints(givens, |state| {
            let steps = chain(state);
            for (index, step) in steps.iter().enumerate() {
                check_candidates(state, &steps[..index], step);
            }
            let mut grid: Grid = state.givens;
            for at in engine::Cell::all().filter(|&at| state.answers.get(at).is_some()) {
                grid.set(at, state.answers.get(at));
            }
            let HintOutcome::Chain(raw) = engine::hint(&grid) else { panic!("expected a chain") };
            differs_from_the_engine += usize::from(raw != steps);
        });
    }
    assert!(differs_from_the_engine > 0, "no hint of the sample exercises the rule");
}

/// The hints the shell's gallery and tests draw are real ones: each is what
/// this reducer answers on that board.
#[test]
fn the_shells_sample_hints_are_what_the_reducer_gives() {
    let text = include_str!("../../../../shell/src/dev/hint-samples.json");
    let samples: BTreeMap<String, State> = serde_json::from_str(text).unwrap();
    assert_eq!(samples.len(), 8);
    for (name, state) in samples {
        let asked = State { hint: None, hints_used: 0, ..state.clone() };
        let script = Script { state: asked, now_ms: 0 }.hint();
        assert_eq!(script.state.hint, state.hint, "{name}");
    }
}
