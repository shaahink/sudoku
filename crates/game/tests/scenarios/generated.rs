//! Rules that must hold whatever she does, over long scripts of pseudo-random
//! commands. The scripts are the same on every run.

use crate::support::{
    CHECKED, Modes, Script, UNCHECKED, cell, digit, empties, every_action, givens, right, solution,
};
use engine::Grid;
use game::{Action, EntryKind, Notes, Phase, State, load};

/// Xorshift: enough to scatter commands, and no dependency.
struct Dice(u64);

impl Dice {
    fn new(seed: u64) -> Self {
        Self(seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1)
    }

    fn below(&mut self, limit: u8) -> u8 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        u8::try_from((self.0 >> 32) % u64::from(limit)).unwrap()
    }

    /// Mostly notes, so clean-ups have something to remove.
    fn entry(&mut self, at: u8) -> Action {
        let any = digit(self.below(9) + 1);
        match self.below(10) {
            0 => Action::Erase,
            1 => Action::Enter { digit: any, kind: EntryKind::Answer },
            2 | 3 => Action::Enter { digit: digit(right(at)), kind: EntryKind::Answer },
            _ => Action::Enter { digit: any, kind: EntryKind::Note },
        }
    }

    /// Any of the thirteen commands. Entries come up most; a new game or a
    /// restart rarely, or no script would get anywhere.
    fn command(&mut self, at: u8) -> Action {
        match self.below(40) {
            0 => every_action()[usize::from(self.below(13))].clone(),
            1..=4 => every_action()[usize::from(self.below(4)) + 9].clone(),
            5 | 6 => Action::Undo,
            _ => self.entry(at),
        }
    }
}

fn board(state: &State) -> (Grid, Notes) {
    (state.answers, state.notes.clone())
}

/// Entries, notes and erases on random cells that keep the game in play, up
/// to the most steps Undo holds. Returns the board after each step.
fn long_script(modes: Modes, seed: u64) -> Vec<Script> {
    let mut dice = Dice::new(seed);
    let mut reached = vec![Script::new_game(modes)];
    while reached.len() <= game::UNDO_LIMIT {
        let last = reached.last().unwrap();
        let at = dice.below(81);
        let next = last.clone().select(at).send(dice.entry(at));
        let stepped = next.state.undo.len() > last.state.undo.len();
        if stepped && next.state.phase == Phase::Playing {
            reached.push(next);
        }
    }
    reached
}

#[test]
fn undoing_every_step_returns_through_every_board_to_the_start() {
    for modes in [CHECKED, UNCHECKED] {
        for seed in 1..=5 {
            let reached = long_script(modes, seed);
            let cleaned = reached.last().unwrap().state.undo.iter().any(|s| s.changes.len() > 2);
            assert!(cleaned, "the script should make an answer clean up notes");
            let mut script = reached.last().unwrap().clone();
            for expected in reached.iter().rev().skip(1) {
                script = script.undo();
                assert_eq!(board(&script.state), board(&expected.state), "{modes:?} {seed}");
            }
            assert_eq!(board(&script.state), (Grid::EMPTY, Notes::EMPTY));
        }
    }
}

#[test]
fn undoing_any_prefix_returns_to_the_start() {
    for modes in [CHECKED, UNCHECKED] {
        for prefix in long_script(modes, 99).into_iter().step_by(13) {
            let steps = prefix.state.undo.len();
            let back = (0..steps).fold(prefix, |script, _| script.undo());
            assert_eq!(board(&back.state), (Grid::EMPTY, Notes::EMPTY), "after {steps} steps");
            assert!(back.state.undo.is_empty());
        }
    }
}

/// Runs scripts of every command from every phase and hands on each state.
fn wander(mut visit: impl FnMut(&State)) {
    for seed in 1..=2 {
        for start in [Phase::None, Phase::Playing, Phase::Paused, Phase::Won, Phase::Lost] {
            let mut dice = Dice::new(seed);
            let mut script = Script::in_phase(start);
            visit(&script.state);
            for _ in 0..300 {
                let at = dice.below(81);
                script = script.wait(u64::from(dice.below(200))).select(at);
                visit(&script.state);
                script = script.send(dice.command(at));
                visit(&script.state);
            }
        }
    }
}

#[test]
fn a_given_never_changes_whatever_is_sent() {
    let fixed: Vec<u8> = (0..81).filter(|index| !empties().contains(index)).collect();
    let mut seen = Vec::new();
    wander(|state| {
        if !seen.contains(&state.phase) {
            seen.push(state.phase);
        }
        if state.phase == Phase::None {
            return;
        }
        assert_eq!((state.givens, state.solution), (givens(), solution()));
        for &index in &fixed {
            assert_eq!(state.answers.get(cell(index)), None);
            assert!(state.notes.get(cell(index)).is_empty());
        }
    });
    assert_eq!(seen.len(), 5, "the scripts should pass through every phase");
}

#[test]
fn every_state_is_consistent_and_survives_a_save_and_load() {
    wander(|state| {
        let text = serde_json::to_string(state).unwrap();
        let loaded = load(Some(&text));
        assert_eq!(loaded.problem, None, "{text}");
        assert_eq!(loaded.state, *state);
        assert_eq!(loaded.migrated_from, None);
    });
}
