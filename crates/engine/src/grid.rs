use std::fmt;
use std::str::FromStr;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::cell::Cell;
use crate::digit::Digit;
use crate::error::GridError;

/// 81 cells, each a digit or empty. As text it is 81 characters, row by row,
/// with `0` for an empty cell; `.` is also read as empty.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(try_from = "String", into = "String")]
#[ts(export, type = "string")]
pub struct Grid([Option<Digit>; 81]);

impl Grid {
    pub const EMPTY: Self = Self([None; 81]);

    pub const fn get(&self, cell: Cell) -> Option<Digit> {
        self.0[cell.index()]
    }

    pub const fn set(&mut self, cell: Cell, digit: Option<Digit>) {
        self.0[cell.index()] = digit;
    }

    pub fn is_full(&self) -> bool {
        self.0.iter().all(Option::is_some)
    }

    pub fn filled(&self) -> usize {
        self.0.iter().flatten().count()
    }
}

impl Default for Grid {
    fn default() -> Self {
        Self::EMPTY
    }
}

impl FromStr for Grid {
    type Err = GridError;

    fn from_str(text: &str) -> Result<Self, Self::Err> {
        let length = text.chars().count();
        if length != Cell::COUNT {
            return Err(GridError::Length(length));
        }
        let mut grid = Self::EMPTY;
        for (at, found) in text.chars().enumerate() {
            grid.0[at] = match found {
                '0' | '.' => None,
                _ => Some(Digit::from_char(found).ok_or(GridError::Character { at, found })?),
            };
        }
        Ok(grid)
    }
}

impl fmt::Display for Grid {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let text: String = self.0.iter().map(|digit| digit.map_or('0', Digit::to_char)).collect();
        f.write_str(&text)
    }
}

impl TryFrom<String> for Grid {
    type Error = GridError;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        text.parse()
    }
}

impl From<Grid> for String {
    fn from(grid: Grid) -> Self {
        grid.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TEXT: &str =
        "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

    #[test]
    fn round_trips_through_text() {
        let grid: Grid = TEXT.parse().unwrap();
        assert_eq!(grid.to_string(), TEXT);
        assert_eq!(grid.filled(), 25);
        assert_eq!(grid.get(Cell::new(4).unwrap()).map(Digit::get), Some(5));
        assert_eq!(grid.get(Cell::new(0).unwrap()), None);
    }

    #[test]
    fn reads_a_dot_as_empty() {
        let dotted = TEXT.replace('0', ".");
        assert_eq!(dotted.parse::<Grid>().unwrap(), TEXT.parse::<Grid>().unwrap());
    }

    #[test]
    fn names_what_is_wrong() {
        assert_eq!("123".parse::<Grid>(), Err(GridError::Length(3)));
        let bad = TEXT.replacen('5', "x", 1);
        assert_eq!(bad.parse::<Grid>(), Err(GridError::Character { at: 4, found: 'x' }));
    }

    #[test]
    fn is_a_string_in_json() {
        let grid: Grid = TEXT.parse().unwrap();
        assert_eq!(serde_json::to_string(&grid).unwrap(), format!("\"{TEXT}\""));
        assert!(serde_json::from_str::<Grid>("\"12\"").is_err());
    }
}
