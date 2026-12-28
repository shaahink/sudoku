use std::fmt;

/// A number that does not name a cell, a digit, a house or a candidate set.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct OutOfRange {
    pub what: &'static str,
    pub value: u16,
}

impl fmt::Display for OutOfRange {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{} is not a valid {}", self.value, self.what)
    }
}

impl std::error::Error for OutOfRange {}

/// Text that is not an 81-character grid.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GridError {
    Length(usize),
    Character { at: usize, found: char },
}

impl fmt::Display for GridError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Length(found) => write!(f, "a grid has 81 cells, found {found}"),
            Self::Character { at, found } => write!(f, "cell {at} holds {found:?}, not a digit"),
        }
    }
}

impl std::error::Error for GridError {}
