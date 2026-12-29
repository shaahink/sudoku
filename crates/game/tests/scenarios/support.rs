//! The command-script runner. A reducer test is a script of commands and the
//! state it should leave (design.md §5, "Tests are command scripts").
//!
//!     let state = Script::new_game(Modes::default()).select(0).answer(7).state;

use std::sync::LazyLock;

use engine::{Candidates, Cell, Digit, Grid, Solutions, solve};
use game::{Action, Command, EntryKind, Hint, NewGame, Phase, State, apply};

/// The first rating-3.0 puzzle of the public bank. Never a grid from the
/// reference app (D7).
pub const GIVENS: &str =
    "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

pub fn givens() -> Grid {
    GIVENS.parse().unwrap()
}

static SOLUTION: LazyLock<Grid> = LazyLock::new(|| match solve(&givens()) {
    Solutions::One(solution) => solution,
    other => panic!("the fixture puzzle must have one solution, found {other:?}"),
});

pub fn solution() -> Grid {
    *SOLUTION
}

pub fn cell(index: u8) -> Cell {
    Cell::new(index).unwrap()
}

pub fn digit(value: u8) -> Digit {
    Digit::new(value).unwrap()
}

/// The digit the solution holds at a cell.
pub fn right(index: u8) -> u8 {
    solution().get(cell(index)).unwrap().get()
}

/// A digit the solution does not hold at a cell. `nth` 0 to 7 gives eight
/// different ones.
pub fn wrong(index: u8, nth: u8) -> u8 {
    (right(index) + nth) % 9 + 1
}

/// The cells that are not givens, ascending.
pub fn empties() -> Vec<u8> {
    (0..81).filter(|&index| givens().get(cell(index)).is_none()).collect()
}

pub fn notes(digits: &[u8]) -> Candidates {
    digits.iter().map(|&value| digit(value)).collect()
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Modes {
    pub mistakes_on: bool,
    pub repeats_shown: bool,
    pub hints_on: bool,
}

pub const CHECKED: Modes = Modes { mistakes_on: true, repeats_shown: false, hints_on: true };
pub const UNCHECKED: Modes = Modes { mistakes_on: false, repeats_shown: false, hints_on: true };
pub const REPEATS: Modes = Modes { repeats_shown: true, ..UNCHECKED };

pub fn fixture_game(modes: Modes) -> NewGame {
    NewGame {
        level: "master".to_owned(),
        puzzle_id: "00011fedd787".to_owned(),
        givens: givens(),
        solution: solution(),
        mistakes_on: modes.mistakes_on,
        repeats_shown: modes.repeats_shown,
        hints_on: modes.hints_on,
    }
}

/// One of each command. The entry and the selection are ones `in_phase` leaves
/// room for.
pub fn every_action() -> [Action; 13] {
    [
        Action::NewGame(Box::new(fixture_game(UNCHECKED))),
        Action::SelectCell { cell: cell(80) },
        Action::Enter { digit: digit(3), kind: EntryKind::Note },
        Action::Erase,
        Action::ToggleNotesMode,
        Action::Undo,
        Action::RequestHint,
        Action::DismissHint,
        Action::Restart,
        Action::Pause,
        Action::Resume,
        Action::Suspend,
        Action::Wake,
    ]
}

#[derive(Clone, Debug)]
pub struct Script {
    pub state: State,
    pub now_ms: u64,
}

impl Script {
    /// Starts the fixture puzzle at time 1000.
    pub fn new_game(modes: Modes) -> Self {
        let script = Self { state: State::blank(), now_ms: 1000 };
        script.send(Action::NewGame(Box::new(fixture_game(modes))))
    }

    /// Starts any puzzle that has one solution, with its solution worked out.
    pub fn new_game_on(givens: &str, modes: Modes) -> Self {
        let givens: Grid = givens.parse().unwrap();
        let Solutions::One(solution) = solve(&givens) else { panic!("{givens} is not a puzzle") };
        let game = NewGame { givens, solution, ..fixture_game(modes) };
        Self { state: State::blank(), now_ms: 1000 }.send(Action::NewGame(Box::new(game)))
    }

    /// A game with something for every command to act on, brought to a phase.
    /// Mistakes and hints are on, and a second has been played.
    pub fn in_phase(phase: Phase) -> Self {
        let mut played = Self::new_game(CHECKED).solve(&[0]).select(1).note(2).note(7).wait(1000);
        played.state.hint = Some(Hint::Stuck);
        let script = match phase {
            Phase::None => Self { state: State::blank(), now_ms: 1000 },
            Phase::Playing => played,
            Phase::Paused => played.send(Action::Pause),
            Phase::Won => played.solve(&empties()[1..]),
            Phase::Lost => played.answer(wrong(1, 0)).answer(wrong(1, 1)).answer(wrong(1, 2)),
        };
        assert_eq!(script.state.phase, phase);
        script
    }

    /// Sends one command. The scripts only ever start playable games, so an
    /// error here is a failed test.
    pub fn send(mut self, action: Action) -> Self {
        self.state = apply(&self.state, &Command { now_ms: self.now_ms, action }).unwrap();
        self
    }

    /// Lets time pass before the next command.
    pub fn wait(mut self, ms: u64) -> Self {
        self.now_ms += ms;
        self
    }

    pub fn select(self, index: u8) -> Self {
        self.send(Action::SelectCell { cell: cell(index) })
    }

    pub fn answer(self, value: u8) -> Self {
        self.send(Action::Enter { digit: digit(value), kind: EntryKind::Answer })
    }

    pub fn note(self, value: u8) -> Self {
        self.send(Action::Enter { digit: digit(value), kind: EntryKind::Note })
    }

    pub fn erase(self) -> Self {
        self.send(Action::Erase)
    }

    pub fn undo(self) -> Self {
        self.send(Action::Undo)
    }

    pub fn hint(self) -> Self {
        self.send(Action::RequestHint)
    }

    /// Not a rule: gives back the hints used, so a test can ask for more than three.
    pub fn with_all_hints_left(mut self) -> Self {
        self.state.hints_used = 0;
        self
    }

    /// Selects each cell in turn and enters its correct answer.
    pub fn solve(self, cells: &[u8]) -> Self {
        cells.iter().fold(self, |script, &index| script.select(index).answer(right(index)))
    }

    pub fn answer_at(&self, index: u8) -> Option<u8> {
        self.state.answers.get(cell(index)).map(Digit::get)
    }

    pub fn notes_at(&self, index: u8) -> Candidates {
        self.state.notes.get(cell(index))
    }
}
