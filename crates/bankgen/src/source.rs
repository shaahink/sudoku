use std::fmt;
use std::str::FromStr;

use engine::{Grid, GridError};
use serde::{Deserialize, Serialize};

use crate::fingerprint::Fingerprint;

/// Which file of which bank the puzzles come from.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    pub repository: String,
    pub commit: String,
    pub file: String,
    pub fingerprint: String,
}

impl Source {
    /// The one source this program is written for. The commit was checked by
    /// comparing git's own hash of the file with the hash the commit lists; the
    /// fingerprint is of that same file, so every later run is held to it.
    pub fn pinned() -> Self {
        Self {
            repository: "https://github.com/grantm/sudoku-exchange-puzzle-bank".to_owned(),
            commit: "d8c8ebaee0c08c412cfba96af1923dfa61c83317".to_owned(),
            file: "hard.txt".to_owned(),
            fingerprint: "76fa93f2175b3d6d".to_owned(),
        }
    }

    pub fn is_of(&self, text: &str) -> bool {
        self.fingerprint == Fingerprint::of(text.as_bytes()).to_string()
    }
}

/// A published rating, held in tenths so it can be compared exactly.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(try_from = "String", into = "String")]
pub struct Rating(u16);

impl FromStr for Rating {
    type Err = LineError;

    /// One or two digits, a point and one digit.
    fn from_str(text: &str) -> Result<Self, Self::Err> {
        let tenths = || {
            let (whole, tenth) = text.split_once('.')?;
            let digits = |part: &str| part.bytes().all(|byte| byte.is_ascii_digit());
            let shape = matches!(whole.len(), 1..=2) && tenth.len() == 1;
            if !shape || !digits(whole) || !digits(tenth) {
                return None;
            }
            Some(whole.parse::<u16>().ok()? * 10 + tenth.parse::<u16>().ok()?)
        };
        tenths().map(Self).ok_or(LineError::Rating)
    }
}

impl fmt::Display for Rating {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}.{}", self.0 / 10, self.0 % 10)
    }
}

impl TryFrom<String> for Rating {
    type Error = LineError;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        text.parse()
    }
}

impl From<Rating> for String {
    fn from(rating: Rating) -> Self {
        rating.to_string()
    }
}

/// One puzzle of the source: `<12-character id> <81 digits>  <rating>`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SourceLine {
    pub id: String,
    pub givens: Grid,
    pub published: Rating,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LineError {
    Fields(usize),
    Id,
    Givens(GridError),
    Rating,
}

impl fmt::Display for LineError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Fields(found) => write!(f, "expected 3 fields, found {found}"),
            Self::Id => f.write_str("the id is not 12 hexadecimal characters"),
            Self::Givens(error) => write!(f, "the givens: {error}"),
            Self::Rating => f.write_str("the rating is not a number with one decimal"),
        }
    }
}

impl std::error::Error for LineError {}

impl FromStr for SourceLine {
    type Err = LineError;

    fn from_str(line: &str) -> Result<Self, Self::Err> {
        let fields: Vec<&str> = line.split_whitespace().collect();
        let [id, givens, published] = fields[..] else {
            return Err(LineError::Fields(fields.len()));
        };
        if id.len() != 12 || !id.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            return Err(LineError::Id);
        }
        // The engine also reads a dot as empty. This source only writes 0.
        if let Some(at) = givens.chars().position(|character| character == '.') {
            return Err(LineError::Givens(GridError::Character { at, found: '.' }));
        }
        let givens = givens.parse().map_err(LineError::Givens)?;
        Ok(Self { id: id.to_owned(), givens, published: published.parse()? })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const GIVENS: &str =
        "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

    fn read(line: &str) -> Result<SourceLine, LineError> {
        line.parse()
    }

    #[test]
    fn reads_a_line_as_the_bank_writes_it() {
        let line = read(&format!("00011fedd787 {GIVENS}  3.0")).unwrap();
        assert_eq!(line.id, "00011fedd787");
        assert_eq!(line.givens.to_string(), GIVENS);
        assert_eq!(line.published, "3.0".parse().unwrap());
    }

    #[test]
    fn names_what_is_wrong_with_a_line() {
        let id = "00011fedd787";
        assert_eq!(read(""), Err(LineError::Fields(0)));
        assert_eq!(read(&format!("{id} {GIVENS}")), Err(LineError::Fields(2)));
        assert_eq!(read(&format!("{id} {GIVENS} 3.0 x")), Err(LineError::Fields(4)));
        assert_eq!(read(&format!("00011fedd78 {GIVENS}  3.0")), Err(LineError::Id));
        assert_eq!(read(&format!("00011fedd78z {GIVENS}  3.0")), Err(LineError::Id));
        assert_eq!(
            read(&format!("{id} {}  3.0", &GIVENS[1..])),
            Err(LineError::Givens(GridError::Length(80)))
        );
        for found in ['.', 'x'] {
            let givens = GIVENS.replacen('5', &found.to_string(), 1);
            assert_eq!(
                read(&format!("{id} {givens}  3.0")),
                Err(LineError::Givens(GridError::Character { at: 4, found }))
            );
        }
        for rating in ["3", "3.", ".3", "3.05", "-3.0", "+3.0", "3.x", "100.0"] {
            let line = format!("{id} {GIVENS}  {rating}");
            assert_eq!(read(&line), Err(LineError::Rating), "{rating}");
        }
    }

    #[test]
    fn ratings_compare_by_value_and_print_as_they_were_read() {
        let rating = |text: &str| text.parse::<Rating>().unwrap();
        assert!(rating("3.4") < rating("4.0") && rating("4.0") < rating("10.0"));
        assert_eq!(rating("3.0").to_string(), "3.0");
    }
}
