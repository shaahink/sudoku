use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::cell::Cell;
use crate::error::OutOfRange;

/// Which row, column or box: 0 to 8, counted from the top or the left. Boxes
/// are counted row by row.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, TS)]
#[serde(try_from = "u8", into = "u8")]
#[ts(export, type = "number")]
pub struct HouseIndex(u8);

impl HouseIndex {
    pub const fn new(value: u8) -> Option<Self> {
        if value < 9 { Some(Self(value)) } else { None }
    }

    pub const fn get(self) -> u8 {
        self.0
    }
}

impl TryFrom<u8> for HouseIndex {
    type Error = OutOfRange;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        Self::new(value).ok_or(OutOfRange { what: "house index", value: u16::from(value) })
    }
}

impl From<HouseIndex> for u8 {
    fn from(index: HouseIndex) -> Self {
        index.0
    }
}

/// A row, a column or a box: nine cells that must hold nine different digits.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum House {
    Row(HouseIndex),
    Column(HouseIndex),
    Box(HouseIndex),
}

impl House {
    /// Rows, then columns, then boxes. This is the search order techniques rely on.
    pub const ALL: [Self; 27] = build_all();

    pub const fn row(index: u8) -> Option<Self> {
        match HouseIndex::new(index) {
            Some(index) => Some(Self::Row(index)),
            None => None,
        }
    }

    pub const fn column(index: u8) -> Option<Self> {
        match HouseIndex::new(index) {
            Some(index) => Some(Self::Column(index)),
            None => None,
        }
    }

    pub const fn box_(index: u8) -> Option<Self> {
        match HouseIndex::new(index) {
            Some(index) => Some(Self::Box(index)),
            None => None,
        }
    }

    /// The three houses a cell belongs to: its row, its column, its box.
    pub const fn of(cell: Cell) -> [Self; 3] {
        [
            Self::Row(HouseIndex(cell.row())),
            Self::Column(HouseIndex(cell.column())),
            Self::Box(HouseIndex(cell.box_index())),
        ]
    }

    /// The nine cells, ascending.
    pub const fn cells(self) -> [Cell; 9] {
        HOUSE_CELLS[self.slot()]
    }

    pub const fn contains(self, cell: Cell) -> bool {
        match self {
            Self::Row(index) => cell.row() == index.0,
            Self::Column(index) => cell.column() == index.0,
            Self::Box(index) => cell.box_index() == index.0,
        }
    }

    pub const fn is_line(self) -> bool {
        !matches!(self, Self::Box(_))
    }

    const fn slot(self) -> usize {
        match self {
            Self::Row(index) => index.0 as usize,
            Self::Column(index) => 9 + index.0 as usize,
            Self::Box(index) => 18 + index.0 as usize,
        }
    }
}

/// The 20 other cells that share a row, column or box with this one, ascending.
pub const fn peers(cell: Cell) -> [Cell; 20] {
    PEERS[cell.index()]
}

const HOUSE_CELLS: [[Cell; 9]; 27] = build_house_cells();
const PEERS: [[Cell; 20]; 81] = build_peers();

const fn build_all() -> [House; 27] {
    let mut all = [House::Row(HouseIndex(0)); 27];
    let mut index = 0u8;
    while index < 9 {
        all[index as usize] = House::Row(HouseIndex(index));
        all[9 + index as usize] = House::Column(HouseIndex(index));
        all[18 + index as usize] = House::Box(HouseIndex(index));
        index += 1;
    }
    all
}

const fn house_cell(slot: u8, position: u8) -> u8 {
    let index = slot % 9;
    match slot / 9 {
        0 => index * 9 + position,
        1 => position * 9 + index,
        _ => (index / 3 * 3 + position / 3) * 9 + index % 3 * 3 + position % 3,
    }
}

const fn build_house_cells() -> [[Cell; 9]; 27] {
    let mut table = [[Cell::wrap(0); 9]; 27];
    let mut slot = 0u8;
    while slot < 27 {
        let mut position = 0u8;
        while position < 9 {
            table[slot as usize][position as usize] = Cell::wrap(house_cell(slot, position));
            position += 1;
        }
        slot += 1;
    }
    table
}

const fn share_a_house(a: Cell, b: Cell) -> bool {
    a.row() == b.row() || a.column() == b.column() || a.box_index() == b.box_index()
}

const fn peers_of(cell: Cell) -> [Cell; 20] {
    let mut found = [Cell::wrap(0); 20];
    let mut count = 0;
    let mut index = 0u8;
    while index < 81 {
        let other = Cell::wrap(index);
        if index as usize != cell.index() && share_a_house(cell, other) {
            found[count] = other;
            count += 1;
        }
        index += 1;
    }
    found
}

const fn build_peers() -> [[Cell; 20]; 81] {
    let mut table = [[Cell::wrap(0); 20]; 81];
    let mut index = 0u8;
    while index < 81 {
        table[index as usize] = peers_of(Cell::wrap(index));
        index += 1;
    }
    table
}

#[cfg(test)]
mod tests {
    use super::*;

    fn indices(cells: &[Cell]) -> Vec<usize> {
        cells.iter().map(|cell| cell.index()).collect()
    }

    #[test]
    fn lists_the_cells_of_each_kind_of_house() {
        assert_eq!(indices(&House::row(1).unwrap().cells()), [9, 10, 11, 12, 13, 14, 15, 16, 17]);
        assert_eq!(
            indices(&House::column(8).unwrap().cells()),
            [8, 17, 26, 35, 44, 53, 62, 71, 80]
        );
        assert_eq!(indices(&House::box_(4).unwrap().cells()), [30, 31, 32, 39, 40, 41, 48, 49, 50]);
    }

    #[test]
    fn every_cell_is_in_its_three_houses_and_no_other() {
        for cell in Cell::all() {
            let own = House::of(cell);
            for house in House::ALL {
                assert_eq!(house.cells().contains(&cell), own.contains(&house));
                assert_eq!(house.contains(cell), own.contains(&house));
            }
        }
    }

    #[test]
    fn a_cell_has_twenty_distinct_peers_and_is_not_one_of_them() {
        for cell in Cell::all() {
            let list = peers(cell);
            assert!(list.windows(2).all(|pair| pair[0] < pair[1]));
            assert!(!list.contains(&cell));
            assert!(list.iter().all(|&other| share_a_house(cell, other)));
        }
    }

    #[test]
    fn search_order_is_rows_then_columns_then_boxes() {
        assert_eq!(House::ALL[0], House::row(0).unwrap());
        assert_eq!(House::ALL[9], House::column(0).unwrap());
        assert_eq!(House::ALL[26], House::box_(8).unwrap());
    }

    #[test]
    fn serialises_as_a_one_key_object() {
        let json = serde_json::to_string(&House::box_(3).unwrap()).unwrap();
        assert_eq!(json, r#"{"box":3}"#);
        assert!(serde_json::from_str::<House>(r#"{"row":9}"#).is_err());
    }
}
