//! What a run prints, for whoever is tuning the level table.

use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Write;

use engine::Technique;

use crate::assess::Graded;
use crate::levels::Table;
use crate::select::Selection;

pub fn report(table: &Table, selection: &Selection) -> String {
    let mut text = format!(
        "{} lines read, {} malformed, {} without exactly one solution\n",
        selection.lines,
        selection.malformed.len(),
        selection.not_unique
    );
    for (line, error) in selection.malformed.iter().take(10) {
        text += &format!("  line {line}: {error}\n");
    }
    text += &agreement(selection);
    text += &supply(table, selection);
    for level in &table.levels {
        if let Some(tally) = selection.levels.get(&level.id) {
            text += &profile(&level.id, &tally.kept);
        }
    }
    text
}

fn agreement(selection: &Selection) -> String {
    let ratings: BTreeSet<_> = selection.agreement.keys().map(|(rating, _)| *rating).collect();
    let columns: Vec<Option<Technique>> =
        Technique::LADDER.into_iter().map(Some).chain([None]).collect();
    let name = |column: &Option<Technique>| {
        column.map_or("not finished".to_owned(), |technique| format!("{technique:?}"))
    };
    let mut text =
        "\nPublished rating against the hardest step the engine needed\n\nrating".to_owned();
    text.extend(columns.iter().map(|column| format!("{:>14}", name(column))));
    for rating in ratings {
        let _ = write!(text, "\n{:<6}", rating.to_string());
        for &column in &columns {
            let count = selection.agreement.get(&(rating, column)).copied().unwrap_or(0);
            let _ = write!(text, "{count:>14}");
        }
    }
    text + "\n"
}

fn supply(table: &Table, selection: &Selection) -> String {
    let mut text = format!(
        "\nSupply (skip_symmetric = {}, keep = {})\n\n{:<10}{:>8}{:>14}{:>8}{:>12}{:>9}\n",
        table.skip_symmetric,
        table.keep,
        "level",
        "graded",
        "other rating",
        "supply",
        "asymmetric",
        "shipped"
    );
    for level in &table.levels {
        let Some(tally) = selection.levels.get(&level.id) else { continue };
        let _ = writeln!(
            text,
            "{:<10}{:>8}{:>14}{:>8}{:>12}{:>9}",
            level.id,
            tally.graded,
            tally.other_rating,
            tally.supply(),
            tally.asymmetric_supply(),
            tally.kept.len()
        );
    }
    text
}

/// What the shipped puzzles of one level are like.
fn profile(id: &str, kept: &[Graded]) -> String {
    let mut text = format!("\n{id}: the {} shipped\n", kept.len());
    let mut by_skill: BTreeMap<u32, u32> = BTreeMap::new();
    for puzzle in kept {
        *by_skill.entry(puzzle.grade.skill_steps()).or_default() += 1;
    }
    for (steps, puzzles) in by_skill {
        let _ = writeln!(text, "  {steps} skill steps: {puzzles}");
    }
    let _ = writeln!(text, "  givens: {}", spread(kept.iter().map(|p| p.line.givens.filled())));
    for technique in Technique::LADDER {
        let counts = || kept.iter().map(|puzzle| puzzle.grade.count(technique));
        let _ = writeln!(
            text,
            "  {:<13} in {:>3} puzzles, {:>5} steps, {}",
            format!("{technique:?}"),
            counts().filter(|&count| count > 0).count(),
            counts().sum::<u32>(),
            spread(counts())
        );
    }
    text
}

fn spread<T: Ord + Copy + std::fmt::Display>(values: impl Iterator<Item = T>) -> String {
    let mut sorted: Vec<T> = values.collect();
    sorted.sort_unstable();
    match (sorted.first(), sorted.get(sorted.len() / 2), sorted.last()) {
        (Some(least), Some(middle), Some(most)) => {
            format!("least {least}, median {middle}, most {most}")
        }
        _ => "none".to_owned(),
    }
}
