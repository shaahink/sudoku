use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::digit::Digit;
use crate::error::OutOfRange;

/// A set of digits, one bit each: bit `d - 1` set means digit `d` is in the set.
/// Used for the candidates of a cell and for her pencilled notes.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(try_from = "u16", into = "u16")]
#[ts(export, type = "number")]
pub struct Candidates(u16);

impl Candidates {
    pub const EMPTY: Self = Self(0);
    pub const ALL: Self = Self(0x1FF);

    pub const fn contains(self, digit: Digit) -> bool {
        self.0 & digit.bit() != 0
    }

    #[must_use]
    pub const fn with(self, digit: Digit) -> Self {
        Self(self.0 | digit.bit())
    }

    #[must_use]
    pub const fn without(self, digit: Digit) -> Self {
        Self(self.0 & !digit.bit())
    }

    #[must_use]
    pub const fn union(self, other: Self) -> Self {
        Self(self.0 | other.0)
    }

    #[must_use]
    pub const fn intersection(self, other: Self) -> Self {
        Self(self.0 & other.0)
    }

    #[must_use]
    pub const fn difference(self, other: Self) -> Self {
        Self(self.0 & !other.0)
    }

    pub const fn len(self) -> u32 {
        self.0.count_ones()
    }

    pub const fn is_empty(self) -> bool {
        self.0 == 0
    }

    /// The digit, when exactly one is left.
    pub fn only(self) -> Option<Digit> {
        if self.len() == 1 { self.iter().next() } else { None }
    }

    /// The digits in the set, ascending.
    pub fn iter(self) -> impl Iterator<Item = Digit> {
        Digit::ALL.into_iter().filter(move |&digit| self.contains(digit))
    }

    pub const fn bits(self) -> u16 {
        self.0
    }
}

impl FromIterator<Digit> for Candidates {
    fn from_iter<I: IntoIterator<Item = Digit>>(digits: I) -> Self {
        digits.into_iter().fold(Self::EMPTY, Self::with)
    }
}

impl TryFrom<u16> for Candidates {
    type Error = OutOfRange;

    fn try_from(bits: u16) -> Result<Self, Self::Error> {
        if bits <= Self::ALL.0 {
            Ok(Self(bits))
        } else {
            Err(OutOfRange { what: "candidate set", value: bits })
        }
    }
}

impl From<Candidates> for u16 {
    fn from(set: Candidates) -> Self {
        set.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn digit(value: u8) -> Digit {
        Digit::new(value).unwrap()
    }

    #[test]
    fn adds_removes_and_counts() {
        let set = Candidates::EMPTY.with(digit(3)).with(digit(7));
        assert!(set.contains(digit(3)) && set.contains(digit(7)) && !set.contains(digit(5)));
        assert_eq!(set.len(), 2);
        assert_eq!(set.without(digit(3)).only(), Some(digit(7)));
        assert_eq!(set.only(), None);
        assert_eq!(Candidates::ALL.len(), 9);
    }

    #[test]
    fn iterates_ascending() {
        let set: Candidates = [digit(9), digit(1), digit(4)].into_iter().collect();
        assert_eq!(set.iter().map(Digit::get).collect::<Vec<_>>(), [1, 4, 9]);
    }

    #[test]
    fn refuses_a_tenth_bit_from_json() {
        assert!(serde_json::from_str::<Candidates>("511").is_ok());
        assert!(serde_json::from_str::<Candidates>("512").is_err());
    }
}
