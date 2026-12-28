//! `cargo run --release -p bankgen` from the root of the workspace reads
//! `hard.txt` and writes the shipped bank. The two paths can be given instead:
//! `cargo run --release -p bankgen -- <source file> <folder to write>`.

#![forbid(unsafe_code)]

use std::error::Error;
use std::fs;
use std::path::Path;
use std::process::ExitCode;

use bankgen::{BankInfo, Source, Table, assess_all, level_file, report, select};

const SOURCE: &str = "crates/bankgen/input/hard.txt";
const BANK: &str = "shell/public/bank";

fn main() -> ExitCode {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let done = match &arguments[..] {
        [] => run(Path::new(SOURCE), Path::new(BANK)),
        [source, bank] => run(Path::new(source), Path::new(bank)),
        _ => Err("usage: bankgen [<source file> <folder to write>]".into()),
    };
    match done {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("bankgen: {error}");
            ExitCode::FAILURE
        }
    }
}

fn run(source: &Path, bank: &Path) -> Result<(), Box<dyn Error>> {
    let table = Table::shipped()?;
    let text = fs::read_to_string(source).map_err(|e| format!("{}: {e}", source.display()))?;
    let pinned = Source::pinned();
    if !pinned.is_of(&text) {
        let Source { file, repository, commit, .. } = pinned;
        return Err(
            format!("{} is not {file} of {repository} at {commit}", source.display()).into()
        );
    }
    let selection = select(&table, assess_all(&text));
    println!("{}", report(&table, &selection));

    fs::create_dir_all(bank)?;
    for (id, tally) in &selection.levels {
        fs::write(bank.join(format!("{id}.txt")), level_file(&tally.kept))?;
    }
    fs::write(bank.join("bank.json"), BankInfo::new(&table, &selection).to_json()?)?;
    println!("Written to {}", bank.display());
    Ok(())
}
