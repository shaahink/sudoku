//! The committed bank against the source it was drawn from. The source is not
//! in git, so on a machine without it this says so and passes.

use std::fs;
use std::io::Write;

use bankgen::{Source, SourceLine, Table, assess_all, is_symmetric, level_file, select};

use crate::shipped::read;

/// The source, or nothing after saying that the test was skipped. Written to
/// the stream itself, because the test runner hides what a passing test prints.
fn source() -> Option<String> {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/input/hard.txt");
    let text = fs::read_to_string(path).ok();
    if text.is_none() {
        writeln!(std::io::stderr(), "SKIPPED the source file check: there is no {path}").unwrap();
    }
    text
}

/// Whether a line could ship, judged by what is cheap to look at. Grading the
/// whole source takes minutes in a debug build; this leaves a few thousand.
fn could_ship(table: &Table, line: &str) -> bool {
    let line: SourceLine = line.parse().unwrap();
    let rated = table.levels.iter().any(|level| level.published.contains(&line.published));
    rated && !(table.skip_symmetric && is_symmetric(&line.givens))
}

#[test]
fn each_level_ships_the_first_puzzles_of_the_source_that_fit_it() {
    let Some(text) = source() else { return };
    assert!(Source::pinned().is_of(&text), "not the pinned source file");
    let table = Table::shipped().unwrap();
    let shipped = |level: &str| read(&format!("{level}.txt"));
    let last_shipped = |level: &str| {
        let last = shipped(level).lines().last().unwrap()[..12].to_owned();
        text.lines().position(|line| line.starts_with(&last)).unwrap()
    };
    let end = table.levels.iter().map(|level| last_shipped(&level.id)).max().unwrap();
    let lines: Vec<&str> =
        text.lines().take(end + 1).filter(|line| could_ship(&table, line)).collect();
    let selection = select(&table, assess_all(&lines.join("\n")));
    for level in &table.levels {
        assert_eq!(level_file(&selection.levels[&level.id].kept), shipped(&level.id));
    }
}
