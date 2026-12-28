use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::error::OutOfRange;

/// One of the 81 cells, counted row by row from the top left.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, TS)]
#[serde(try_from = "u8", into = "u8")]
#[ts(export, type = "number")]
pub struct Cell(u8);

impl Cell {
    pub const COUNT: usize = 81;

    pub const fn new(index: u8) -> Option<Self> {
        if index < 81 { Some(Self(index)) } else { None }
    }

    pub const fn at(row: u8, column: u8) -> Option<Self> {
        if row < 9 && column < 9 { Some(Self(row * 9 + column)) } else { None }
    }

    /// Total, for building the const tables: any input lands on a real cell.
    pub(crate) const fn wrap(index: u8) -> Self {
        Self(index % 81)
    }

    pub const fn index(self) -> usize {
        self.0 as usize
    }

    pub const fn row(self) -> u8 {
        self.0 / 9
    }

    pub const fn column(self) -> u8 {
        self.0 % 9
    }

    pub const fn box_index(self) -> u8 {
        (self.0 / 27) * 3 + (self.0 % 9) / 3
    }

    /// Every cell, ascending. This is the search order techniques rely on.
    pub fn all() -> impl Iterator<Item = Self> {
        (0..81).map(Self)
    }
}

impl TryFrom<u8> for Cell {
    type Error = OutOfRange;

    fn try_from(index: u8) -> Result<Self, Self::Error> {
        Self::new(index).ok_or(OutOfRange { what: "cell", value: u16::from(index) })
    }
}

impl From<Cell> for u8 {
    fn from(cell: Cell) -> Self {
        cell.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_an_index_past_the_grid() {
        assert!(Cell::new(80).is_some());
        assert!(Cell::new(81).is_none());
        assert!(Cell::at(9, 0).is_none());
    }

    #[test]
    fn knows_its_row_column_and_box() {
        let cell = Cell::at(4, 7).unwrap();
        assert_eq!((cell.row(), cell.column(), cell.box_index()), (4, 7, 5));
        assert_eq!(cell.index(), 43);
    }

    #[test]
    fn refuses_a_bad_index_from_json() {
        assert!(serde_json::from_str::<Cell>("80").is_ok());
        assert!(serde_json::from_str::<Cell>("81").is_err());
    }
}
