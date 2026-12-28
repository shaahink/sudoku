use std::collections::BTreeMap;

use engine::Technique;

use crate::assess::{Assessment, Graded, is_symmetric};
use crate::levels::{Need, Table};
use crate::source::{LineError, Rating};

/// What became of the puzzles that grade into one level.
#[derive(Clone, Debug, Default)]
pub struct LevelTally {
    /// Every puzzle the engine puts in the level.
    pub graded: u32,
    /// Of those, the ones whose published rating is not on the level's list.
    pub other_rating: u32,
    /// Of the rest, the ones whose clues have 180-degree symmetry.
    pub symmetric: u32,
    /// The puzzles to ship, in the source's order.
    pub kept: Vec<Graded>,
}

impl LevelTally {
    /// What could ship if symmetry were not looked at.
    pub const fn supply(&self) -> u32 {
        self.graded - self.other_rating
    }

    pub const fn asymmetric_supply(&self) -> u32 {
        self.supply() - self.symmetric
    }
}

/// The outcome of a run over the whole source.
#[derive(Clone, Debug, Default)]
pub struct Selection {
    pub lines: usize,
    /// With the line number, counted from 1.
    pub malformed: Vec<(usize, LineError)>,
    pub not_unique: u32,
    /// By level id.
    pub levels: BTreeMap<String, LevelTally>,
    /// Puzzles at each published rating by the hardest step they needed, or
    /// nothing when the ladder does not finish them.
    pub agreement: BTreeMap<(Rating, Option<Technique>), u32>,
}

/// Sorts the assessed puzzles into the levels of the table, keeping the first
/// of each in the order given.
pub fn select(table: &Table, assessments: impl IntoIterator<Item = Assessment>) -> Selection {
    let mut selection = Selection::default();
    for level in &table.levels {
        selection.levels.insert(level.id.clone(), LevelTally::default());
    }
    for assessment in assessments {
        selection.lines += 1;
        match assessment {
            Assessment::Malformed(error) => selection.malformed.push((selection.lines, error)),
            Assessment::NotUnique => selection.not_unique += 1,
            Assessment::Graded(graded) => selection.sort(table, graded),
        }
    }
    selection
}

impl Selection {
    fn sort(&mut self, table: &Table, graded: Box<Graded>) {
        let need = Need::of(&graded.grade);
        let hardest = need.map(|need| need.hardest);
        *self.agreement.entry((graded.line.published, hardest)).or_default() += 1;
        let Some(level) = need.and_then(|need| table.level_of(need)) else { return };
        let tally = self.levels.entry(level.id.clone()).or_default();
        tally.graded += 1;
        if !level.published.contains(&graded.line.published) {
            tally.other_rating += 1;
            return;
        }
        let symmetric = is_symmetric(&graded.line.givens);
        tally.symmetric += u32::from(symmetric);
        if tally.kept.len() < table.keep && !(symmetric && table.skip_symmetric) {
            tally.kept.push(*graded);
        }
    }
}
