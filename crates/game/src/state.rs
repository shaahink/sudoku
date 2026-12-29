use engine::{Candidates, Cell, Digit, Grid, Step};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::notes::Notes;

/// The save format this build writes. A change to `State` that an older build
/// could not read raises it, with a migration in `save` and a new fixture.
pub const FORMAT: u32 = 1;

/// The most steps Undo can take back.
pub const UNDO_LIMIT: usize = 200;

/// The mistake that ends the game.
pub const MISTAKE_LIMIT: u8 = 3;

/// The hints one game allows.
pub const HINT_LIMIT: u8 = 3;

/// One sitting, whole. This JSON is what crosses the boundary and what is
/// written to storage (design.md §5 and §8).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct State {
    pub v: u32,
    pub phase: Phase,
    pub level: String,
    pub puzzle_id: String,
    pub givens: Grid,
    pub solution: Grid,
    /// Her answers. A given is not an answer: its cell is empty here.
    pub answers: Grid,
    /// A cell holds an answer or notes, never both.
    pub notes: Notes,
    pub selected: Option<Cell>,
    /// Whether a plain digit tap pencils.
    pub notes_mode: bool,
    pub mistakes_on: bool,
    /// Mistakes are off, and an answer that repeats a digit in its row, column
    /// or box still shows red. Saves from before v0.2.0 do not have it.
    #[serde(default)]
    pub repeats_shown: bool,
    pub hints_on: bool,
    pub mistakes: u8,
    pub hints_used: u8,
    /// Time played.
    pub elapsed_ms: u64,
    /// When the clock last advanced, or nothing while it is stopped.
    pub last_ms: Option<u64>,
    pub undo: Vec<UndoStep>,
    pub hint: Option<Hint>,
}

impl State {
    /// "No game yet": what a first launch starts from.
    pub fn blank() -> Self {
        Self {
            v: FORMAT,
            phase: Phase::None,
            level: String::new(),
            puzzle_id: String::new(),
            givens: Grid::EMPTY,
            solution: Grid::EMPTY,
            answers: Grid::EMPTY,
            notes: Notes::EMPTY,
            selected: None,
            notes_mode: false,
            mistakes_on: false,
            repeats_shown: false,
            hints_on: false,
            mistakes: 0,
            hints_used: 0,
            elapsed_ms: 0,
            last_ms: None,
            undo: Vec::new(),
            hint: None,
        }
    }

    /// Every cell matches the solution.
    pub(crate) fn is_solved(&self) -> bool {
        Cell::all()
            .all(|cell| self.givens.get(cell).or(self.answers.get(cell)) == self.solution.get(cell))
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Phase {
    None,
    Playing,
    Paused,
    Won,
    Lost,
}

/// What one Enter or Erase changed, so Undo can put it back exactly.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UndoStep {
    pub changes: Vec<CellChange>,
}

/// What a cell held before the change.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CellChange {
    pub cell: Cell,
    pub answer: Option<Digit>,
    pub notes: Candidates,
}

/// The hint on show (design.md §5, Hints).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Hint {
    /// The last step places a digit; the earlier ones only remove.
    Chain {
        steps: Vec<Step>,
    },
    /// No technique the engine has finds a step.
    Stuck,
    Solved,
    /// Mistakes are off and an answer is wrong. It does not say where.
    BoardWrong,
}
