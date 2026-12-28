use engine::{Grade, Technique};
use serde::{Deserialize, Serialize};

use crate::source::Rating;

/// What a level is, as data (design.md §4, D16).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Level {
    /// The level's id in the app, and the name of its file.
    pub id: String,
    /// What the hardest step may be.
    pub hardest: Vec<Technique>,
    pub min_skill_steps: u32,
    /// Nothing means no upper limit.
    pub max_skill_steps: Option<u32>,
    /// The ratings the source may give a puzzle of this level.
    pub published: Vec<Rating>,
}

/// The settings a bank is made with.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Table {
    /// Puzzles shipped per level.
    pub keep: usize,
    /// Leave out puzzles whose clues have 180-degree symmetry.
    pub skip_symmetric: bool,
    pub levels: Vec<Level>,
}

/// The part of a grade that decides a level.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Need {
    pub hardest: Technique,
    pub skill_steps: u32,
}

impl Need {
    /// Nothing when the ladder does not finish the puzzle: no level may hold it.
    pub fn of(grade: &Grade) -> Option<Self> {
        let hardest = grade.hardest().filter(|_| grade.solved)?;
        Some(Self { hardest, skill_steps: grade.skill_steps() })
    }
}

impl Level {
    pub fn holds(&self, need: Need) -> bool {
        self.hardest.contains(&need.hardest)
            && need.skill_steps >= self.min_skill_steps
            && self.max_skill_steps.is_none_or(|max| need.skill_steps <= max)
    }

    /// Whether some puzzle could belong to both.
    pub fn overlaps(&self, other: &Self) -> bool {
        let reaches = |low: &Self, high: &Self| {
            low.max_skill_steps.is_none_or(|max| max >= high.min_skill_steps)
        };
        self.hardest.iter().any(|technique| other.hardest.contains(technique))
            && reaches(self, other)
            && reaches(other, self)
    }
}

impl Table {
    /// The one level a puzzle belongs to. The reader refuses a table whose
    /// levels overlap, so there is never a second.
    pub fn level_of(&self, need: Need) -> Option<&Level> {
        self.levels.iter().find(|level| level.holds(need))
    }
}

#[cfg(test)]
mod tests {
    use engine::Grid;
    use engine::Technique::{Claiming, HiddenPair, HiddenSingle, NakedPair, NakedSingle, Pointing};

    use super::*;

    fn level_of(hardest: Technique, skill_steps: u32) -> Option<String> {
        let table = Table::shipped().unwrap();
        table.level_of(Need { hardest, skill_steps }).map(|level| level.id.clone())
    }

    /// design.md §4: Master is a pair with 1 or 2 skill steps, Extreme a pair
    /// with 3 to 5. Six or more are held back.
    #[test]
    fn each_side_of_every_boundary_in_the_table() {
        for hardest in [NakedPair, HiddenPair] {
            assert_eq!(level_of(hardest, 0), None);
            assert_eq!(level_of(hardest, 1).as_deref(), Some("master"));
            assert_eq!(level_of(hardest, 2).as_deref(), Some("master"));
            assert_eq!(level_of(hardest, 3).as_deref(), Some("extreme"));
            assert_eq!(level_of(hardest, 5).as_deref(), Some("extreme"));
            assert_eq!(level_of(hardest, 6), None);
        }
        for easier in [HiddenSingle, NakedSingle, Pointing, Claiming] {
            for skill_steps in 0..=6 {
                assert_eq!(level_of(easier, skill_steps), None, "{easier:?} {skill_steps}");
            }
        }
    }

    #[test]
    fn a_puzzle_the_ladder_does_not_finish_has_no_need_to_match() {
        assert_eq!(Need::of(&engine::grade(&Grid::EMPTY)), None);
        let mut grade = engine::grade(&pair_puzzle());
        assert_eq!(Need::of(&grade).map(|need| need.hardest), Some(NakedPair));
        grade.solved = false;
        assert_eq!(Need::of(&grade), None);
    }

    fn pair_puzzle() -> Grid {
        "000050000000206000064000390045000810000020000000107000053000980090804060100030004"
            .parse()
            .unwrap()
    }

    fn level(hardest: &[Technique], min: u32, max: Option<u32>) -> Level {
        Level {
            id: "test".to_owned(),
            hardest: hardest.to_vec(),
            min_skill_steps: min,
            max_skill_steps: max,
            published: vec![],
        }
    }

    #[test]
    fn a_level_with_no_limit_holds_any_number_of_skill_steps() {
        let open = level(&[HiddenPair], 0, None);
        for skill_steps in [0, 1, 81] {
            assert!(open.holds(Need { hardest: HiddenPair, skill_steps }));
        }
    }

    #[test]
    fn levels_overlap_when_one_puzzle_could_be_in_both() {
        let low = level(&[NakedPair, HiddenPair], 1, Some(2));
        for (other, expected) in [
            (level(&[HiddenPair], 2, Some(5)), true),
            (level(&[HiddenPair], 3, Some(5)), false),
            (level(&[HiddenPair], 0, None), true),
            (level(&[HiddenPair], 3, None), false),
            (level(&[Claiming], 1, Some(2)), false),
        ] {
            assert_eq!(low.overlaps(&other), expected, "{other:?}");
            assert_eq!(other.overlaps(&low), expected, "{other:?}");
        }
    }
}
