//! The committed bank, checked without the source file: this is what CI has.
//! The files are made by `cargo run --release -p bankgen`. When a test here
//! says the bank is stale, that is the command to run.

use std::collections::BTreeSet;
use std::fs;
use std::path::PathBuf;

use bankgen::{BankInfo, Grader, Need, Source, Table, is_symmetric};
use engine::{Grid, Solutions, grade, solve};

struct Shipped {
    id: String,
    givens: Grid,
    solution: Grid,
}

pub fn read(file: &str) -> String {
    let folder = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../shell/public/bank");
    fs::read_to_string(folder.join(file)).unwrap()
}

fn info() -> BankInfo {
    serde_json::from_str(&read("bank.json")).unwrap()
}

fn puzzles(level: &str) -> Vec<Shipped> {
    let puzzle = |line: &str| {
        let fields: Vec<&str> = line.split(' ').collect();
        let [id, givens, solution] = fields[..] else { panic!("{level}: {line}") };
        assert_eq!(id.len(), 12, "{level}: {line}");
        // Read back and written again, so only 0 stands for an empty cell.
        let givens: Grid = givens.parse().unwrap();
        let solution: Grid = solution.parse().unwrap();
        assert_eq!(line, format!("{id} {givens} {solution}"));
        Shipped { id: id.to_owned(), givens, solution }
    };
    let text = read(&format!("{level}.txt"));
    assert!(text.ends_with('\n') && !text.contains('\r'), "{level}: line endings");
    text.split_terminator('\n').map(puzzle).collect()
}

#[test]
fn the_bank_was_made_by_this_grader_with_these_settings() {
    let info = info();
    assert_eq!(info.grader, Grader::current(), "stale: run bankgen again");
    assert_eq!(info.settings, Table::shipped().unwrap(), "stale: run bankgen again");
    assert_eq!(info.source, Source::pinned(), "stale: run bankgen again");
    assert_eq!(read("bank.json"), info.to_json().unwrap());
}

#[test]
fn each_level_has_the_puzzles_the_counts_state() {
    let info = info();
    let ids = |levels: Vec<&String>| levels.into_iter().cloned().collect::<Vec<_>>();
    assert_eq!(
        ids(info.levels.iter().map(|level| &level.id).collect()),
        ids(info.settings.levels.iter().map(|level| &level.id).collect())
    );
    for level in &info.levels {
        assert_eq!(puzzles(&level.id).len(), level.shipped, "{}", level.id);
        assert_eq!(level.shipped, info.settings.keep, "{} is short", level.id);
    }
}

#[test]
fn every_puzzle_has_one_solution_and_it_is_the_one_on_the_line() {
    for level in info().levels {
        for puzzle in puzzles(&level.id) {
            assert_eq!(solve(&puzzle.givens), Solutions::One(puzzle.solution), "{}", puzzle.id);
        }
    }
}

#[test]
fn every_puzzle_grades_into_the_level_it_ships_in() {
    let table = Table::shipped().unwrap();
    for level in info().levels {
        for puzzle in puzzles(&level.id) {
            let need = Need::of(&grade(&puzzle.givens));
            let found = need.and_then(|need| table.level_of(need)).map(|level| &level.id);
            assert_eq!(found, Some(&level.id), "{}", puzzle.id);
        }
    }
}

#[test]
fn no_puzzle_ships_twice() {
    let (mut ids, mut grids) = (BTreeSet::new(), BTreeSet::new());
    for level in info().levels {
        for puzzle in puzzles(&level.id) {
            assert!(ids.insert(puzzle.id.clone()), "{} is repeated", puzzle.id);
            assert!(grids.insert(puzzle.givens.to_string()), "{} is repeated", puzzle.id);
        }
    }
}

#[test]
fn no_puzzle_has_symmetric_clues_while_the_setting_is_on() {
    if !Table::shipped().unwrap().skip_symmetric {
        return;
    }
    for level in info().levels {
        for puzzle in puzzles(&level.id) {
            assert!(!is_symmetric(&puzzle.givens), "{}", puzzle.id);
        }
    }
}
