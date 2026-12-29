use engine::{Cell, Digit, Grid};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// One thing that happened, and when. The shell owns the clock and passes the
/// time in: the reducer never reads one (design.md §3, "Time is not a seam").
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Command {
    pub now_ms: u64,
    pub action: Action,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
#[ts(export)]
pub enum Action {
    /// Boxed because two grids make it far larger than every other action.
    NewGame(Box<NewGame>),
    SelectCell {
        cell: Cell,
    },
    /// The shell decides `kind` from the notes mode and her gesture, so the
    /// reducer never asks how she chose.
    Enter {
        digit: Digit,
        kind: EntryKind,
    },
    Erase,
    ToggleNotesMode,
    Undo,
    RequestHint,
    DismissHint,
    Restart,
    /// Hers: the grid hides.
    Pause,
    Resume,
    /// The shell's, sent when the app is hidden. Stops the clock, hides nothing.
    Suspend,
    /// The shell's, sent when the app is shown and after every load.
    Wake,
}

/// Which puzzle to start, and its modes, fixed until the next new game.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NewGame {
    pub level: String,
    pub puzzle_id: String,
    pub givens: Grid,
    pub solution: Grid,
    pub mistakes_on: bool,
    /// Means something only with mistakes off.
    pub repeats_shown: bool,
    pub hints_on: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum EntryKind {
    Answer,
    Note,
}
