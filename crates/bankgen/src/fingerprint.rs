use std::fmt;

use engine::{Grade, Technique, grade};
use serde::{Deserialize, Serialize};

use crate::source::SourceLine;

/// FNV-1a, 64 bits. It notices a change; it is not a defence against one.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Fingerprint(u64);

impl Fingerprint {
    pub fn of(bytes: &[u8]) -> Self {
        Self(bytes.iter().fold(0xcbf2_9ce4_8422_2325, |hash, &byte| {
            (hash ^ u64::from(byte)).wrapping_mul(0x0000_0100_0000_01b3)
        }))
    }
}

impl fmt::Display for Fingerprint {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{:016x}", self.0)
    }
}

/// The engine's own sample: 400 puzzles on both sides of what the ladder solves.
const SAMPLE: &str = include_str!("../../engine/tests/data/bank-sample.txt");

/// Which grader made a bank. The engine carries no version number, so the
/// version is taken from what the grader does: a fingerprint of its grades for
/// the engine's sample. A grader that grades differently has a different one.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Grader {
    pub version: String,
    pub ladder: Vec<Technique>,
}

impl Grader {
    pub fn current() -> Self {
        Self { version: version_of(grade), ladder: Technique::LADDER.to_vec() }
    }
}

fn version_of(grade: impl Fn(&engine::Grid) -> Grade) -> String {
    let grades: String = SAMPLE
        .lines()
        .filter_map(|line| line.parse::<SourceLine>().ok())
        .map(|line| {
            let grade = grade(&line.givens);
            let counts = Technique::LADDER.map(|technique| grade.count(technique));
            format!("{} {} {counts:?}\n", line.id, grade.solved)
        })
        .collect();
    Fingerprint::of(grades.as_bytes()).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_the_published_test_values_for_fnv_1a() {
        assert_eq!(Fingerprint::of(b"").to_string(), "cbf29ce484222325");
        assert_eq!(Fingerprint::of(b"a").to_string(), "af63dc4c8601ec8c");
        assert_eq!(Fingerprint::of(b"foobar").to_string(), "85944171f73967e8");
    }

    #[test]
    fn the_whole_sample_is_read() {
        let read = SAMPLE.lines().filter(|line| line.parse::<SourceLine>().is_ok()).count();
        assert_eq!(read, 400);
    }

    /// One puzzle graded differently is enough to change the version.
    #[test]
    fn a_grader_that_disagrees_on_one_puzzle_has_another_version() {
        let first: SourceLine = SAMPLE.lines().next().unwrap().parse().unwrap();
        let other = version_of(|givens| {
            let mut graded = grade(givens);
            graded.solved ^= *givens == first.givens;
            graded
        });
        assert_eq!(version_of(grade), Grader::current().version);
        assert_ne!(other, Grader::current().version);
    }
}
