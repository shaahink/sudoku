use std::fmt;

use engine::{Candidates, Cell};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Her pencilled notes: one set of digits for each of the 81 cells. In JSON
/// it is an array of 81 numbers, each a nine-bit set.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(try_from = "Vec<Candidates>", into = "Vec<Candidates>")]
#[ts(export, type = "Array<number>")]
pub struct Notes([Candidates; 81]);

impl Notes {
    pub const EMPTY: Self = Self([Candidates::EMPTY; 81]);

    pub const fn get(&self, cell: Cell) -> Candidates {
        self.0[cell.index()]
    }

    pub const fn set(&mut self, cell: Cell, notes: Candidates) {
        self.0[cell.index()] = notes;
    }
}

/// A notes array that does not have 81 entries.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct NotesLength(pub usize);

impl fmt::Display for NotesLength {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "notes cover 81 cells, found {}", self.0)
    }
}

impl std::error::Error for NotesLength {}

impl TryFrom<Vec<Candidates>> for Notes {
    type Error = NotesLength;

    fn try_from(list: Vec<Candidates>) -> Result<Self, Self::Error> {
        let length = list.len();
        <[Candidates; 81]>::try_from(list).map(Self).map_err(|_| NotesLength(length))
    }
}

impl From<Notes> for Vec<Candidates> {
    fn from(notes: Notes) -> Self {
        notes.0.to_vec()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_an_array_of_81_numbers_in_json() {
        let json = serde_json::to_string(&Notes::EMPTY).unwrap();
        assert_eq!(json.matches('0').count(), 81);
        assert_eq!(serde_json::from_str::<Notes>(&json).unwrap(), Notes::EMPTY);
    }

    #[test]
    fn refuses_a_short_array_or_a_tenth_bit() {
        assert!(serde_json::from_str::<Notes>("[0,0,0]").is_err());
        let bad = format!("[512{}]", ",0".repeat(80));
        assert!(serde_json::from_str::<Notes>(&bad).is_err());
    }
}
