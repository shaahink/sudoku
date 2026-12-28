use std::num::NonZero;
use std::panic::resume_unwind;
use std::thread;

use engine::{Cell, Grade, Grid, Solutions, grade, solve};

use crate::source::{LineError, SourceLine};

/// A source puzzle with exactly one solution, and what it needs.
#[derive(Clone, Debug)]
pub struct Graded {
    pub line: SourceLine,
    pub solution: Grid,
    pub grade: Grade,
}

#[derive(Clone, Debug)]
pub enum Assessment {
    Malformed(LineError),
    /// It has no solution, or more than one.
    NotUnique,
    Graded(Box<Graded>),
}

/// Everything that can be said about one line without looking at another.
pub fn assess(line: &str) -> Assessment {
    let line: SourceLine = match line.parse() {
        Ok(line) => line,
        Err(error) => return Assessment::Malformed(error),
    };
    let Solutions::One(solution) = solve(&line.givens) else { return Assessment::NotUnique };
    let grade = grade(&line.givens);
    Assessment::Graded(Box::new(Graded { line, solution, grade }))
}

/// Assesses every line, spread over the machine's cores. The results are in the
/// order of the lines, whatever the number of cores.
pub fn assess_all(text: &str) -> Vec<Assessment> {
    let lines: Vec<&str> = text.lines().collect();
    let workers = thread::available_parallelism().map_or(1, NonZero::get);
    let share = lines.len().div_ceil(workers).max(1);
    thread::scope(|scope| {
        let parts: Vec<_> = lines
            .chunks(share)
            .map(|part| scope.spawn(|| part.iter().map(|line| assess(line)).collect::<Vec<_>>()))
            .collect();
        // A worker that failed must stop the run, not leave its lines out.
        parts
            .into_iter()
            .flat_map(|part| part.join().unwrap_or_else(|e| resume_unwind(e)))
            .collect()
    })
}

/// Whether the clues keep their places when the grid is turned upside down.
pub fn is_symmetric(givens: &Grid) -> bool {
    let clues: Vec<bool> = Cell::all().map(|cell| givens.get(cell).is_some()).collect();
    clues.iter().eq(clues.iter().rev())
}

#[cfg(test)]
mod tests {
    use super::*;

    const PUZZLE: &str =
        "000050000000206000064000390045000810000020000000107000053000980090804060100030004";

    #[test]
    fn symmetry_is_about_where_the_clues_are_not_what_they_are() {
        let with = |clues: &[(u8, char)]| {
            let mut text = vec!['0'; 81];
            for &(cell, digit) in clues {
                text[usize::from(cell)] = digit;
            }
            is_symmetric(&text.iter().collect::<String>().parse().unwrap())
        };
        assert!(with(&[(0, '1'), (80, '2')]));
        assert!(with(&[(40, '5'), (10, '1'), (70, '2')]));
        assert!(!with(&[(0, '1')]));
        // A reflection, left to right, is not a half turn.
        assert!(!with(&[(0, '1'), (8, '2')]));
        assert!(!is_symmetric(&PUZZLE.parse().unwrap()));
    }

    #[test]
    fn a_line_is_malformed_or_not_unique_or_graded() {
        let line = |givens: &str| assess(&format!("00011fedd787 {givens}  3.0"));
        assert!(matches!(assess("rubbish"), Assessment::Malformed(LineError::Fields(1))));
        // Without its first clue the puzzle has many solutions; with a clash, none.
        assert!(matches!(line(&PUZZLE.replacen('5', "0", 1)), Assessment::NotUnique));
        assert!(matches!(line(&PUZZLE.replacen("00005", "50005", 1)), Assessment::NotUnique));
        let Assessment::Graded(graded) = line(PUZZLE) else { panic!("expected a grade") };
        assert_eq!(graded.grade, grade(&PUZZLE.parse().unwrap()));
        assert!(graded.solution.is_full());
    }

    #[test]
    fn many_lines_keep_their_order() {
        let text: String = (0..100).map(|n| format!("{n:012} {PUZZLE}  3.0\n")).collect();
        let ids: Vec<String> = assess_all(&text)
            .into_iter()
            .map(|assessment| match assessment {
                Assessment::Graded(graded) => graded.line.id,
                other => panic!("{other:?}"),
            })
            .collect();
        assert_eq!(ids, (0..100).map(|n| format!("{n:012}")).collect::<Vec<_>>());
        assert!(assess_all("").is_empty());
    }
}
