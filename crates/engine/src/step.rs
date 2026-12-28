use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::candidates::Candidates;
use crate::cell::Cell;
use crate::digit::Digit;
use crate::house::House;

/// The techniques the engine knows, easiest first. Declaration order is the
/// ladder order: the grader tries them top to bottom.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Technique {
    HiddenSingle,
    NakedSingle,
    Pointing,
    Claiming,
    NakedPair,
    HiddenPair,
}

impl Technique {
    pub const LADDER: [Self; 6] = [
        Self::HiddenSingle,
        Self::NakedSingle,
        Self::Pointing,
        Self::Claiming,
        Self::NakedPair,
        Self::HiddenPair,
    ];

    /// Position on the ladder, from 0. The match is exhaustive on purpose: a
    /// new variant does not compile until it has a rung.
    pub const fn rung(self) -> usize {
        match self {
            Self::HiddenSingle => 0,
            Self::NakedSingle => 1,
            Self::Pointing => 2,
            Self::Claiming => 3,
            Self::NakedPair => 4,
            Self::HiddenPair => 5,
        }
    }

    /// A single places a digit with no other reasoning. Every other technique
    /// is a skill step (design.md §4, Levels).
    pub const fn is_single(self) -> bool {
        matches!(self, Self::HiddenSingle | Self::NakedSingle)
    }
}

/// What a cell is doing in a pattern. `Hinge` and `Pincer` wait for XY-Wing.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Role {
    Target,
    Member,
    Hinge,
    Pincer,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PatternCell {
    pub cell: Cell,
    pub role: Role,
    /// The cell's candidates as they stood when the step was found.
    pub candidates: Candidates,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Removal {
    pub cell: Cell,
    pub digit: Digit,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Placement {
    pub cell: Cell,
    pub digit: Digit,
}

/// One move of reasoning, as data. It carries no prose: the shell writes the
/// words (design.md §6). What each technique fills in is tabled in §4.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Step {
    pub technique: Technique,
    /// The digit or digits the pattern is about.
    pub digits: Vec<Digit>,
    /// The cells that form it.
    pub pattern: Vec<PatternCell>,
    /// Where the pattern is found.
    pub base: Vec<House>,
    /// Where it removes from, when that differs from `base`.
    pub cover: Vec<House>,
    pub removes: Vec<Removal>,
    pub places: Option<Placement>,
    /// Earlier steps this one relies on, as positions in the same path.
    pub depends_on: Vec<usize>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ladder_order_is_declaration_order() {
        assert!(Technique::LADDER.windows(2).all(|pair| pair[0] < pair[1]));
        for (position, technique) in Technique::LADDER.into_iter().enumerate() {
            assert_eq!(technique.rung(), position);
        }
    }

    #[test]
    fn only_the_two_singles_are_not_skill_steps() {
        let singles: Vec<_> = Technique::LADDER.into_iter().filter(|t| t.is_single()).collect();
        assert_eq!(singles, [Technique::HiddenSingle, Technique::NakedSingle]);
    }

    #[test]
    fn a_technique_is_a_camel_case_word_in_json() {
        assert_eq!(serde_json::to_string(&Technique::HiddenSingle).unwrap(), "\"hiddenSingle\"");
    }
}
