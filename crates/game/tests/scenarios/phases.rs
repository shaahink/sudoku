//! What each command does in each phase (design.md §5): nothing but `NewGame`,
//! `Restart`, `Resume` and `Wake` is accepted outside `playing`.

use crate::support::{Script, cell, every_action, givens, solution};
use game::{Action, Phase, State};

const PHASES: [Phase; 5] = [Phase::None, Phase::Playing, Phase::Paused, Phase::Won, Phase::Lost];

/// `true` where the command changes something besides the clock, for the
/// phases in the order of `PHASES`. The clock has a table of its own.
const fn acts(action: &Action) -> [bool; 5] {
    match action {
        Action::NewGame(_) => [true, true, true, true, true],
        // There is no puzzle to restart before the first game.
        Action::Restart => [false, true, true, true, true],
        Action::Resume => [false, false, true, false, false],
        Action::SelectCell { .. }
        | Action::Enter { .. }
        | Action::Erase
        | Action::ToggleNotesMode
        | Action::Undo
        | Action::DismissHint
        | Action::Pause => [false, true, false, false, false],
        // These two only touch the clock.
        Action::Suspend | Action::Wake => [false; 5],
        // NEXT LANE: becomes the row above once the hint command is built.
        Action::RequestHint => [false; 5],
    }
}

fn without_clock(state: &State) -> State {
    State { elapsed_ms: 0, last_ms: None, ..state.clone() }
}

#[test]
fn each_command_acts_only_in_the_phases_that_accept_it() {
    for action in every_action() {
        for (phase, expected) in PHASES.into_iter().zip(acts(&action)) {
            let before = Script::in_phase(phase);
            let after = before.clone().wait(50).send(action.clone());
            let acted = without_clock(&after.state) != without_clock(&before.state);
            assert_eq!(acted, expected, "{action:?} in {phase:?}");
            if !expected && phase != Phase::Playing {
                assert_eq!(after.state, before.state, "{action:?} in {phase:?}");
            }
        }
    }
}

#[test]
fn the_phase_each_accepted_command_leads_to() {
    for action in every_action() {
        for phase in PHASES {
            let after = Script::in_phase(phase).send(action.clone()).state.phase;
            let expected = match (&action, phase) {
                (Action::NewGame(_), _) => Phase::Playing,
                (Action::Restart, Phase::None) => Phase::None,
                (Action::Restart, _) | (Action::Resume, Phase::Paused) => Phase::Playing,
                (Action::Pause, Phase::Playing) => Phase::Paused,
                _ => phase,
            };
            assert_eq!(after, expected, "{action:?} in {phase:?}");
        }
    }
}

#[test]
fn a_given_is_never_written_to_in_any_phase() {
    for index in (0..81).filter(|&index| givens().get(cell(index)).is_some()) {
        for phase in [Phase::Playing, Phase::Paused, Phase::Won, Phase::Lost] {
            let script = Script::in_phase(phase).select(index).answer(5).note(6).answer(7).erase();
            assert_eq!((script.state.givens, script.state.solution), (givens(), solution()));
            assert_eq!(script.answer_at(index), None);
            assert!(script.notes_at(index).is_empty());
        }
    }
}

#[test]
fn a_pause_keeps_the_board_and_the_selection() {
    let playing = Script::in_phase(Phase::Playing);
    let back = playing.clone().send(Action::Pause).send(Action::Resume);
    assert_eq!(back.state, State { last_ms: Some(back.now_ms), elapsed_ms: 1000, ..playing.state });
}
