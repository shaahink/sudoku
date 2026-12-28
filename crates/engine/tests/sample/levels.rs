//! The sample graded with this ladder, against what design.md §4 (Levels) and
//! `docs/calibration.md` say puzzles at each published rating need.
//!
//! The counts were confirmed puzzle by puzzle against `tools/grade.py`, whose
//! ladder goes on past pairs: it finishes the same puzzles without leaving our
//! six techniques, and names the same hardest one.

use std::collections::BTreeMap;

use engine::{Grade, Technique, grade};

use crate::support::puzzles;

/// Puzzles at one published rating, sorted by what they turned out to need.
#[derive(Debug, Default, PartialEq, Eq)]
struct Row {
    /// Finished, with a naked pair as the hardest step.
    naked_pair: u32,
    /// Finished, with a hidden pair as the hardest step.
    hidden_pair: u32,
    /// Finished without a pair.
    easier: u32,
    /// Not finished: it needs a technique past hidden pair.
    beyond: u32,
    /// Skill steps of the pair-tier puzzles: 1 or 2 (Master), 3 to 5
    /// (Extreme), 6 or more (held back).
    skill: [u32; 3],
}

impl Row {
    fn add(&mut self, grade: &Grade) {
        let tier = match grade.hardest() {
            _ if !grade.solved => &mut self.beyond,
            Some(Technique::NakedPair) => &mut self.naked_pair,
            Some(Technique::HiddenPair) => &mut self.hidden_pair,
            _ => &mut self.easier,
        };
        *tier += 1;
        if grade.solved && grade.hardest() >= Some(Technique::NakedPair) {
            let band = match grade.skill_steps() {
                0..=2 => 0,
                3..=5 => 1,
                _ => 2,
            };
            self.skill[band] += 1;
        }
    }
}

fn table() -> BTreeMap<&'static str, Row> {
    let mut rows: BTreeMap<&str, Row> = BTreeMap::new();
    for puzzle in puzzles() {
        rows.entry(puzzle.rating).or_default().add(&grade(&puzzle.grid));
    }
    rows
}

#[test]
fn the_sample_grades_as_the_design_says() {
    let beyond = |beyond| Row { beyond, ..Row::default() };
    let expected = BTreeMap::from([
        // Published as naked pair; the design's own sample had 274 and 23 of 300.
        ("3.0", Row { naked_pair: 91, hidden_pair: 9, skill: [19, 47, 34], ..Row::default() }),
        // Published as X-Wing; 51 of 300 there finished on a hidden pair.
        ("3.2", Row { hidden_pair: 7, beyond: 43, skill: [0, 3, 4], ..Row::default() }),
        // Published as hidden pair; 276 of 300 there.
        ("3.4", Row { hidden_pair: 92, beyond: 8, skill: [7, 36, 49], ..Row::default() }),
        // Naked triple, Swordfish and XY-Wing: none is on this ladder yet.
        ("3.6", beyond(50)),
        ("3.8", beyond(50)),
        ("4.2", beyond(50)),
    ]);
    assert_eq!(table(), expected);
}

/// The claims themselves, so a change to the table above cannot quietly leave
/// the levels without the puzzles the design draws them from.
#[test]
fn both_first_levels_can_be_drawn_from_the_ratings_they_name() {
    let table = table();
    for rating in ["3.0", "3.4"] {
        let row = &table[rating];
        assert!(row.naked_pair + row.hidden_pair >= 90, "{rating}: {row:?}");
        assert_eq!(row.easier, 0, "{rating}: {row:?}");
        assert!(row.skill[0] > 0 && row.skill[1] > row.skill[0], "{rating}: {row:?}");
    }
    assert!(table["3.0"].naked_pair > table["3.0"].hidden_pair);
}
