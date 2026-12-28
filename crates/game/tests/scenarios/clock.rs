//! The clock (design.md §5, "The clock").

use crate::support::{CHECKED, Script, every_action};
use game::{Action, Phase, State};

/// What half a second does to the time played, and whether the clock is
/// running once the command has been handled.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Time {
    /// The half second is added.
    Adds,
    /// Not added.
    Keeps,
    /// The time played goes back to nothing.
    Zero,
}
use Time::{Adds, Keeps, Zero};

const RUNS: bool = true;
const STOPS: bool = false;

/// In play with the clock running, in play but suspended, paused, and over.
/// A stopped clock has no time to add, so the last three differ from the first.
const fn table(action: &Action) -> [(Time, bool); 4] {
    match action {
        Action::NewGame(_) | Action::Restart => [(Zero, RUNS); 4],
        Action::Wake => [(Keeps, RUNS), (Keeps, RUNS), (Keeps, STOPS), (Keeps, STOPS)],
        Action::Resume => [(Adds, RUNS), (Keeps, STOPS), (Keeps, RUNS), (Keeps, STOPS)],
        Action::Pause | Action::Suspend => {
            [(Adds, STOPS), (Keeps, STOPS), (Keeps, STOPS), (Keeps, STOPS)]
        }
        Action::SelectCell { .. }
        | Action::Enter { .. }
        | Action::Erase
        | Action::ToggleNotesMode
        | Action::Undo
        | Action::RequestHint
        | Action::DismissHint => [(Adds, RUNS), (Keeps, STOPS), (Keeps, STOPS), (Keeps, STOPS)],
    }
}

fn check(before: &Script, action: &Action, (time, runs): (Time, bool), at: &str) {
    let after = before.clone().wait(500).send(action.clone());
    let expected = match time {
        Adds => before.state.elapsed_ms + 500,
        Keeps => before.state.elapsed_ms,
        Zero => 0,
    };
    assert_eq!(after.state.elapsed_ms, expected, "time played: {action:?} {at}");
    let last_ms = runs.then_some(after.now_ms);
    assert_eq!(after.state.last_ms, last_ms, "running: {action:?} {at}");
}

#[test]
fn whether_each_command_adds_time_in_each_phase() {
    // Selecting settles the second `in_phase` waited, so there is time to lose.
    let playing = Script::in_phase(Phase::Playing).select(1);
    assert_eq!(playing.state.elapsed_ms, 1000);
    let suspended = playing.clone().send(Action::Suspend);
    for action in every_action() {
        let [running, asleep, paused, over] = table(&action);
        check(&playing, &action, running, "in play");
        check(&suspended, &action, asleep, "suspended");
        check(&Script::in_phase(Phase::Paused), &action, paused, "paused");
        check(&Script::in_phase(Phase::Won), &action, over, "won");
        check(&Script::in_phase(Phase::Lost), &action, over, "lost");
        let first = matches!(action, Action::NewGame(_));
        check(&Script::in_phase(Phase::None), &action, (Keeps, first), "with no game");
    }
}

#[test]
fn time_away_is_not_counted_when_suspend_got_through() {
    let away = Script::new_game(CHECKED).wait(300).send(Action::Suspend).wait(90_000);
    let back = away.send(Action::Wake).wait(200).select(0).state;
    assert_eq!(back.elapsed_ms, 500);
}

#[test]
fn time_away_is_not_counted_when_the_app_was_killed() {
    let killed = Script::new_game(CHECKED).wait(300).select(0).wait(90_000);
    let back = killed.send(Action::Wake).wait(200).select(1).state;
    assert_eq!(back.elapsed_ms, 500);
}

#[test]
fn a_pause_survives_a_suspend_and_wake() {
    let paused = Script::new_game(CHECKED).wait(300).send(Action::Pause);
    let back = paused.wait(1000).send(Action::Suspend).wait(1000).send(Action::Wake);
    assert_eq!((back.state.phase, back.state.last_ms), (Phase::Paused, None));
    let resumed = back.wait(1000).send(Action::Resume).wait(50).select(0).state;
    assert_eq!((resumed.phase, resumed.elapsed_ms), (Phase::Playing, 350));
}

#[test]
fn a_clock_that_goes_backwards_takes_nothing_away() {
    let mut script = Script::new_game(CHECKED).wait(300).select(0);
    script.now_ms = 40;
    let script = script.select(1);
    assert_eq!((script.state.elapsed_ms, script.state.last_ms), (300, Some(40)));
    assert_eq!(script.wait(100).select(2).state.elapsed_ms, 400);
}

#[test]
fn a_refused_entry_still_advances_the_clock() {
    let script = Script::new_game(CHECKED).select(4).wait(250).answer(5);
    assert_eq!((script.state.elapsed_ms, script.answer_at(4)), (250, None));
}

#[test]
fn an_absurd_time_does_not_overflow() {
    let mut script = Script::new_game(CHECKED);
    script.state = State { elapsed_ms: u64::MAX - 1, last_ms: Some(0), ..script.state };
    assert_eq!(script.select(0).state.elapsed_ms, u64::MAX);
}
