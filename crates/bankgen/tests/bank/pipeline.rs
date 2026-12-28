//! A whole run over the engine's sample of 400 puzzles. The expected numbers
//! are the ones `crates/engine/tests/sample/levels.rs` states, which were
//! checked there against a second grader.

use bankgen::{BankInfo, Selection, Table, assess_all, level_file, report, select};

const SAMPLE: &str = include_str!("../../../engine/tests/data/bank-sample.txt");

fn run(keep: usize, skip_symmetric: bool) -> (Table, Selection) {
    let table = Table { keep, skip_symmetric, ..Table::shipped().unwrap() };
    let selection = select(&table, assess_all(SAMPLE));
    (table, selection)
}

fn ids(selection: &Selection, level: &str) -> Vec<String> {
    selection.levels[level].kept.iter().map(|puzzle| puzzle.line.id.clone()).collect()
}

#[test]
fn a_puzzle_with_another_published_rating_is_counted_and_not_kept() {
    let (_, selection) = run(400, false);
    let tally = |level: &str| {
        let tally = &selection.levels[level];
        (tally.graded, tally.other_rating, tally.kept.len())
    };
    // 19 at 3.0 and 7 at 3.4.
    assert_eq!(tally("master"), (26, 0, 26));
    // 47 at 3.0 and 36 at 3.4; the 3 more were published as X-Wing, 3.2.
    assert_eq!(tally("extreme"), (86, 3, 83));
    let published = |rating: &str| rating.parse().unwrap();
    let kept = selection.levels.values().flat_map(|tally| &tally.kept);
    let mut ratings: Vec<_> = kept.map(|puzzle| puzzle.line.published).collect();
    ratings.sort_unstable();
    ratings.dedup();
    assert_eq!(ratings, [published("3.0"), published("3.4")]);
}

#[test]
fn symmetry_is_counted_either_way_and_left_out_only_when_the_setting_is_on() {
    let ((_, off), (_, on)) = (run(400, false), run(400, true));
    for level in ["master", "extreme"] {
        let (with, without) = (&off.levels[level], &on.levels[level]);
        assert!(with.symmetric > 0 && with.symmetric == without.symmetric);
        assert_eq!(with.kept.len(), usize::try_from(with.supply()).unwrap());
        assert_eq!(without.kept.len(), usize::try_from(with.asymmetric_supply()).unwrap());
    }
}

#[test]
fn a_level_keeps_the_first_of_its_puzzles_in_the_order_of_the_source() {
    let ((_, all), (_, few)) = (run(400, true), run(5, true));
    for level in ["master", "extreme"] {
        assert_eq!(ids(&few, level), ids(&all, level)[..5]);
        let place = |id: &String| SAMPLE.lines().position(|line| line.starts_with(id.as_str()));
        assert!(ids(&all, level).is_sorted_by_key(place));
        assert_eq!(few.levels[level].graded, all.levels[level].graded);
    }
}

#[test]
fn a_line_that_cannot_be_used_is_counted_with_its_number_and_the_rest_still_read() {
    let first = SAMPLE.lines().next().unwrap();
    let empty = format!("{} {}  3.0", &first[..12], "0".repeat(81));
    let text = format!("{first}\nrubbish\n{empty}\n{first}\n");
    let selection = select(&Table::shipped().unwrap(), assess_all(&text));
    assert_eq!((selection.lines, selection.not_unique), (4, 1));
    assert_eq!(selection.malformed.iter().map(|(line, _)| *line).collect::<Vec<_>>(), [2]);
    assert_eq!(selection.agreement.values().sum::<u32>(), 2);
}

#[test]
fn two_runs_write_the_same_bytes() {
    let write = || {
        let (table, selection) = run(20, true);
        let files: Vec<String> =
            selection.levels.values().map(|tally| level_file(&tally.kept)).collect();
        let info = BankInfo::new(&table, &selection).to_json().unwrap();
        (files, info, report(&table, &selection))
    };
    assert_eq!(write(), write());
}
