//! Reads `levels.toml`: exactly the shape that file has, and nothing else. A
//! key it does not know is an error, so a misspelt limit cannot be ignored.

use std::fmt;
use std::str::FromStr;

use engine::Technique;

use crate::levels::{Level, Table};

/// The file is built in, so the program and the tests read the same one.
const LEVELS: &str = include_str!("../levels.toml");

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LevelsError {
    /// Counted from 1. For a missing key, the line that opens its section.
    pub line: usize,
    pub problem: Problem,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Problem {
    Syntax,
    LevelName,
    RepeatedLevel,
    RepeatedKey,
    UnknownKey,
    MissingKey(&'static str),
    Value,
    Overlap,
}

impl fmt::Display for LevelsError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "levels.toml line {}: ", self.line)?;
        match self.problem {
            Problem::Syntax => f.write_str("expected [level] or key = value"),
            Problem::LevelName => f.write_str("a level name is lower-case letters and digits"),
            Problem::RepeatedLevel => f.write_str("this level is already defined"),
            Problem::RepeatedKey => f.write_str("this key is already set"),
            Problem::UnknownKey => f.write_str("this key means nothing here"),
            Problem::MissingKey(key) => write!(f, "{key} is missing"),
            Problem::Value => f.write_str("the value is not one this key takes"),
            Problem::Overlap => f.write_str("a puzzle could be in this level and an earlier one"),
        }
    }
}

impl std::error::Error for LevelsError {}

impl Problem {
    const fn at(self, line: usize) -> LevelsError {
        LevelsError { line, problem: self }
    }
}

impl Table {
    pub fn shipped() -> Result<Self, LevelsError> {
        LEVELS.parse()
    }
}

impl FromStr for Table {
    type Err = LevelsError;

    fn from_str(text: &str) -> Result<Self, Self::Err> {
        let (mut top, sections) = sections(text)?;
        let keep = top.need("keep", |value| value.parse().ok().filter(|&keep| keep > 0))?;
        let skip_symmetric = top.need("skip_symmetric", |value| value.parse().ok())?;
        top.finish()?;
        let mut levels: Vec<Level> = Vec::new();
        for section in sections {
            let line = section.line;
            let level = level(section)?;
            if levels.iter().any(|earlier| earlier.id == level.id) {
                return Err(Problem::RepeatedLevel.at(line));
            }
            if levels.iter().any(|earlier| earlier.overlaps(&level)) {
                return Err(Problem::Overlap.at(line));
            }
            levels.push(level);
        }
        Ok(Self { keep, skip_symmetric, levels })
    }
}

fn level(mut section: Section<'_>) -> Result<Level, LevelsError> {
    let level = Level {
        id: section.name.to_owned(),
        hardest: section.need("hardest", |value| list(value, technique))?,
        min_skill_steps: section.take("min_skill_steps", number)?.unwrap_or(0),
        max_skill_steps: section.take("max_skill_steps", number)?,
        published: section.need("published", |value| list(value, |item| item.parse().ok()))?,
    };
    if level.max_skill_steps.is_some_and(|max| max < level.min_skill_steps) {
        return Err(Problem::Value.at(section.line));
    }
    section.finish()?;
    Ok(level)
}

struct Entry<'a> {
    line: usize,
    key: &'a str,
    value: &'a str,
}

/// The keys under one `[name]`, or before the first one.
struct Section<'a> {
    line: usize,
    name: &'a str,
    entries: Vec<Entry<'a>>,
}

impl<'a> Section<'a> {
    const fn new(line: usize, name: &'a str) -> Self {
        Self { line, name, entries: Vec::new() }
    }

    fn add(&mut self, entry: Entry<'a>) -> Result<(), LevelsError> {
        if self.entries.iter().any(|earlier| earlier.key == entry.key) {
            return Err(Problem::RepeatedKey.at(entry.line));
        }
        self.entries.push(entry);
        Ok(())
    }

    /// Reads a key and removes it, so what is left at the end is unknown.
    fn take<T>(
        &mut self,
        key: &str,
        read: impl Fn(&str) -> Option<T>,
    ) -> Result<Option<T>, LevelsError> {
        let Some(at) = self.entries.iter().position(|entry| entry.key == key) else {
            return Ok(None);
        };
        let entry = self.entries.remove(at);
        read(entry.value).map(Some).ok_or(Problem::Value.at(entry.line))
    }

    fn need<T>(
        &mut self,
        key: &'static str,
        read: impl Fn(&str) -> Option<T>,
    ) -> Result<T, LevelsError> {
        self.take(key, read)?.ok_or(Problem::MissingKey(key).at(self.line))
    }

    fn finish(self) -> Result<(), LevelsError> {
        self.entries.first().map_or(Ok(()), |entry| Err(Problem::UnknownKey.at(entry.line)))
    }
}

fn sections(text: &str) -> Result<(Section<'_>, Vec<Section<'_>>), LevelsError> {
    let mut top = Section::new(1, "");
    let mut levels: Vec<Section<'_>> = Vec::new();
    for (index, full) in text.lines().enumerate() {
        let line = index + 1;
        // No value here can hold a '#', so it always starts a comment.
        let content = full.split_once('#').map_or(full, |(before, _)| before).trim();
        if content.is_empty() {
            continue;
        }
        if let Some(name) = content.strip_prefix('[').and_then(|rest| rest.strip_suffix(']')) {
            let plain = |byte: u8| byte.is_ascii_lowercase() || byte.is_ascii_digit();
            if name.is_empty() || !name.bytes().all(plain) {
                return Err(Problem::LevelName.at(line));
            }
            levels.push(Section::new(line, name));
            continue;
        }
        let (key, value) = content.split_once('=').ok_or(Problem::Syntax.at(line))?;
        let entry = Entry { line, key: key.trim(), value: value.trim() };
        levels.last_mut().unwrap_or(&mut top).add(entry)?;
    }
    Ok((top, levels))
}

fn number(value: &str) -> Option<u32> {
    value.parse().ok()
}

/// One or more items between square brackets, with commas between.
fn list<T>(value: &str, item: impl Fn(&str) -> Option<T>) -> Option<Vec<T>> {
    let inside = value.strip_prefix('[')?.strip_suffix(']')?;
    inside.split(',').map(|part| item(part.trim())).collect()
}

/// The engine's own name for a technique, in quotes: a quoted name is JSON as it
/// stands, so a technique added to the engine is known here at once.
fn technique(item: &str) -> Option<Technique> {
    serde_json::from_str(item).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = "\
keep = 3
skip_symmetric = false # a comment

[one]
hardest = [\"nakedPair\", \"hiddenPair\"]
min_skill_steps = 1
max_skill_steps = 2
published = [3.0, 3.4]
[two]
hardest = [\"claiming\"]
published = [2.8]
";

    #[test]
    fn reads_the_settings_and_the_levels_in_order() {
        let table: Table = GOOD.parse().unwrap();
        let one = Level {
            id: "one".to_owned(),
            hardest: vec![Technique::NakedPair, Technique::HiddenPair],
            min_skill_steps: 1,
            max_skill_steps: Some(2),
            published: vec!["3.0".parse().unwrap(), "3.4".parse().unwrap()],
        };
        let two = Level {
            id: "two".to_owned(),
            hardest: vec![Technique::Claiming],
            min_skill_steps: 0,
            max_skill_steps: None,
            published: vec!["2.8".parse().unwrap()],
        };
        assert_eq!(table, Table { keep: 3, skip_symmetric: false, levels: vec![one, two] });
        assert_eq!(GOOD.replace('\n', "\r\n").parse(), Ok(table));
    }

    #[test]
    fn refuses_anything_else_and_says_where() {
        use Problem::*;
        for (from, to, line, problem) in [
            ("keep = 3", "keep 3", 1, Syntax),
            ("keep = 3", "keep = 0", 1, Value),
            ("keep = 3", "keep = many", 1, Value),
            ("keep = 3", "", 1, MissingKey("keep")),
            ("keep = 3", "keep = 3\nkeep = 4", 2, RepeatedKey),
            ("= false", "= no", 2, Value),
            ("= false", "= false\nskip = true", 3, UnknownKey),
            ("[one]", "[One]", 4, LevelName),
            ("[one]", "[]", 4, LevelName),
            ("[one]", "[one", 4, Syntax),
            ("\"nakedPair\"", "nakedPair", 5, Value),
            ("\"nakedPair\"", "\"naked_pair\"", 5, Value),
            ("max_skill_steps = 2", "max_skill_steps = 0", 4, Value),
            ("max_skill_steps", "max_skil_steps", 7, UnknownKey),
            ("[3.0, 3.4]", "3.0", 8, Value),
            ("[3.0, 3.4]", "[]", 8, Value),
            ("[3.0, 3.4]", "[3]", 8, Value),
            ("[two]", "[one]", 9, RepeatedLevel),
            ("\"claiming\"", "\"hiddenPair\"", 9, Overlap),
            ("published = [2.8]", "", 9, MissingKey("published")),
        ] {
            assert!(GOOD.contains(from), "{from}");
            let table = GOOD.replacen(from, to, 1).parse::<Table>();
            assert_eq!(table, Err(problem.at(line)), "{from} -> {to}");
        }
    }
}
