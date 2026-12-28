//! The command-script runner. A reducer test is a script of commands and the
//! state it should leave (design.md §5, "Tests are command scripts").
//!
//!     let state = Script::new_game(Modes::default()).select(0).answer(7).state;

use engine::{Cell, Digit, Grid, Solutions, solve};
use game::{Action, Command, EntryKind, NewGame, State, apply};

/// The first rating-3.0 puzzle of the public bank. Never a grid from the
/// reference app (D7).
pub const GIVENS: &str =
    "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

pub fn givens() -> Grid {
    GIVENS.parse().unwrap()
}

pub fn solution() -> Grid {
    match solve(&givens()) {
        Solutions::One(solution) => solution,
        other => panic!("the fixture puzzle must have one solution, found {other:?}"),
    }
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

#[derive(Clone, Copy, Default)]
pub struct Modes {
    pub mistakes_on: bool,
    pub hints_on: bool,
}

pub struct Script {
    pub state: State,
    pub now_ms: u64,
}

impl Script {
    /// Starts the fixture puzzle at time 1000.
    pub fn new_game(modes: Modes) -> Self {
        let script = Self { state: State::blank(), now_ms: 1000 };
        script.send(Action::NewGame(Box::new(NewGame {
            level: "master".to_owned(),
            puzzle_id: "00011fedd787".to_owned(),
            givens: givens(),
            solution: solution(),
            mistakes_on: modes.mistakes_on,
            hints_on: modes.hints_on,
        })))
    }

    pub fn send(mut self, action: Action) -> Self {
        self.state = apply(&self.state, &Command { now_ms: self.now_ms, action });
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
}
