use engine::{Board, Candidates, Cell, Digit, Grid, House, Solutions, Step, Technique, solve};

/// 400 puzzles from the public bank: 100 each at ratings 3.0 and 3.4, and 50
/// each at 3.2, 3.6, 3.8 and 4.2. One per line: id, givens, published rating.
const SAMPLE: &str = include_str!("../data/bank-sample.txt");

pub struct Puzzle {
    pub id: &'static str,
    pub grid: Grid,
    pub rating: &'static str,
}

pub fn puzzles() -> impl Iterator<Item = Puzzle> {
    SAMPLE.lines().map(|line| {
        let parts: Vec<&str> = line.split_whitespace().collect();
        let [id, givens, rating] = parts[..] else { panic!("not a sample line: {line}") };
        Puzzle { id, grid: givens.parse().unwrap(), rating }
    })
}

pub fn solution_of(puzzle: &Puzzle) -> Grid {
    let Solutions::One(solution) = solve(&puzzle.grid) else {
        panic!("{} does not have one solution", puzzle.id)
    };
    solution
}

/// What the step gets wrong, in words, or nothing when it is sound.
pub fn fault(step: &Step, solution: &Grid) -> Option<String> {
    let lost =
        step.removes.iter().find(|removal| solution.get(removal.cell) == Some(removal.digit));
    if let Some(removal) = lost {
        return Some(format!("{:?} removes the true digit at {:?}", step.technique, removal.cell));
    }
    let placement = step.places?;
    (solution.get(placement.cell) != Some(placement.digit))
        .then(|| format!("{:?} places a wrong digit at {:?}", step.technique, placement.cell))
}

/// Whether the step's pattern is really there on this board: the absences its
/// reasoning needs (design.md §4, Dependencies) hold, and the digits it is
/// about are still possible where it says. Written from the design's table
/// rather than from the techniques, so the two can disagree.
pub fn pattern_holds(board: &Board, step: &Step) -> bool {
    let cells: Vec<Cell> = step.pattern.iter().map(|part| part.cell).collect();
    let digits: Candidates = step.digits.iter().copied().collect();
    let holds = |cell: Cell, digit: Digit| board.candidates(cell).contains(digit);
    // No cell of the house outside the pattern can take one of the digits.
    let only_in_pattern = |house: &House| {
        let mut others = house.cells().into_iter().filter(|cell| !cells.contains(cell));
        others.all(|cell| board.candidates(cell).intersection(digits).is_empty())
    };
    // The pattern cells can take the digits and nothing else.
    let only_these_digits =
        || cells.iter().all(|&cell| board.candidates(cell).difference(digits).is_empty());
    let in_play = cells.iter().all(|&cell| step.digits.iter().any(|&digit| holds(cell, digit)));
    let sits_in =
        |houses: &[House]| houses.len() == 1 && cells.iter().all(|&cell| houses[0].contains(cell));
    let shape = (cells.len(), step.digits.len(), step.places.is_some());
    in_play
        && match step.technique {
            Technique::HiddenSingle => {
                shape == (1, 1, true) && sits_in(&step.base) && only_in_pattern(&step.base[0])
            }
            Technique::NakedSingle => shape == (1, 1, true) && only_these_digits(),
            Technique::Pointing | Technique::Claiming => {
                matches!(shape, (2..=3, 1, false))
                    && sits_in(&step.base)
                    && sits_in(&step.cover)
                    && step.base[0].is_line() == (step.technique == Technique::Claiming)
                    && step.cover[0].is_line() != step.base[0].is_line()
                    && only_in_pattern(&step.base[0])
            }
            Technique::NakedPair => {
                shape == (2, 2, false) && sits_in(&step.base) && only_these_digits()
            }
            Technique::HiddenPair => {
                shape == (2, 2, false) && sits_in(&step.base) && only_in_pattern(&step.base[0])
            }
        }
}

/// Everything the pattern entitles the step to remove on this board, by the
/// "Result" column of the table in design.md §4.
pub fn entitled(board: &Board, step: &Step) -> Vec<(Cell, Digit)> {
    let cells: Vec<Cell> = step.pattern.iter().map(|part| part.cell).collect();
    let on = |cell: Cell, wanted: &dyn Fn(Digit) -> bool| -> Vec<(Cell, Digit)> {
        board.candidates(cell).iter().filter(|&d| wanted(d)).map(|d| (cell, d)).collect()
    };
    let house = match step.technique {
        Technique::HiddenSingle | Technique::NakedSingle => return vec![],
        Technique::HiddenPair => {
            let others = |digit| !step.digits.contains(&digit);
            return cells.into_iter().flat_map(|cell| on(cell, &others)).collect();
        }
        Technique::Pointing | Technique::Claiming => step.cover[0],
        Technique::NakedPair => step.base[0],
    };
    let rest = house.cells().into_iter().filter(|cell| !cells.contains(cell));
    rest.flat_map(|cell| on(cell, &|digit| step.digits.contains(&digit))).collect()
}
