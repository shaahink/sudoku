use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::error::OutOfRange;

/// A digit from 1 to 9.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, TS)]
#[serde(try_from = "u8", into = "u8")]
#[ts(export, type = "number")]
pub struct Digit(u8);

impl Digit {
    /// Ascending. This is the search order techniques rely on.
    pub const ALL: [Self; 9] =
        [Self(1), Self(2), Self(3), Self(4), Self(5), Self(6), Self(7), Self(8), Self(9)];

    pub const fn new(value: u8) -> Option<Self> {
        if value >= 1 && value <= 9 { Some(Self(value)) } else { None }
    }

    pub const fn get(self) -> u8 {
        self.0
    }

    pub(crate) const fn bit(self) -> u16 {
        1 << (self.0 - 1)
    }

    pub fn from_char(character: char) -> Option<Self> {
        let value = character.to_digit(10)?;
        Self::new(u8::try_from(value).ok()?)
    }

    pub const fn to_char(self) -> char {
        (b'0' + self.0) as char
    }
}

impl TryFrom<u8> for Digit {
    type Error = OutOfRange;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        Self::new(value).ok_or(OutOfRange { what: "digit", value: u16::from(value) })
    }
}

impl From<Digit> for u8 {
    fn from(digit: Digit) -> Self {
        digit.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_one_to_nine_only() {
        assert!(Digit::new(0).is_none());
        assert!(Digit::new(10).is_none());
        assert_eq!(Digit::ALL.map(Digit::get), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    }

    #[test]
    fn reads_and_writes_a_character() {
        assert_eq!(Digit::from_char('7').map(Digit::get), Some(7));
        assert_eq!(Digit::from_char('0'), None);
        assert_eq!(Digit::from_char('.'), None);
        assert_eq!(Digit::new(4).unwrap().to_char(), '4');
    }
}
