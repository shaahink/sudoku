use serde::{Deserialize, Serialize};

use crate::assess::Graded;
use crate::fingerprint::Grader;
use crate::levels::Table;
use crate::select::Selection;
use crate::source::Source;

/// `bank.json`: how the shipped files were made, and what is in them. It holds
/// no date, so the same run always writes the same bytes.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BankInfo {
    pub grader: Grader,
    pub source: Source,
    pub settings: Table,
    /// Lines in the source file.
    pub read: usize,
    pub malformed: usize,
    pub not_unique: u32,
    /// In the order of the level table.
    pub levels: Vec<LevelCounts>,
}

/// The counts of `LevelTally`, by the same names.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LevelCounts {
    pub id: String,
    pub graded: u32,
    pub other_rating: u32,
    pub symmetric: u32,
    pub shipped: usize,
}

impl BankInfo {
    pub fn new(table: &Table, selection: &Selection) -> Self {
        let counts = |level: &crate::Level| {
            let tally = selection.levels.get(&level.id)?;
            Some(LevelCounts {
                id: level.id.clone(),
                graded: tally.graded,
                other_rating: tally.other_rating,
                symmetric: tally.symmetric,
                shipped: tally.kept.len(),
            })
        };
        Self {
            grader: Grader::current(),
            source: Source::pinned(),
            settings: table.clone(),
            read: selection.lines,
            malformed: selection.malformed.len(),
            not_unique: selection.not_unique,
            levels: table.levels.iter().filter_map(counts).collect(),
        }
    }

    pub fn to_json(&self) -> serde_json::Result<String> {
        serde_json::to_string_pretty(self).map(|text| text + "\n")
    }
}

/// The text of `<level>.txt`: `<id> <81 givens> <81 solution digits>` a line,
/// the form `shell/src/bank/parse.ts` reads.
pub fn level_file(kept: &[Graded]) -> String {
    kept.iter()
        .map(|puzzle| format!("{} {} {}\n", puzzle.line.id, puzzle.line.givens, puzzle.solution))
        .collect()
}
