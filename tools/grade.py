"""Calibration scratch, not the game engine.

Reads grids (81 characters, '.' for an empty cell, one grid per line, optional
"name:" prefix), checks each has exactly one solution, then solves it with human
techniques tried easiest-first and reports the hardest one it needed.

    python tools/grade.py reference/puzzles/observed.txt
"""
from __future__ import annotations

import sys
from collections import Counter
from itertools import combinations
from pathlib import Path

ROWS = [[r * 9 + c for c in range(9)] for r in range(9)]
COLS = [[r * 9 + c for r in range(9)] for c in range(9)]
BOXES = [
    [(br * 3 + r) * 9 + bc * 3 + c for r in range(3) for c in range(3)]
    for br in range(3)
    for bc in range(3)
]
HOUSES = ROWS + COLS + BOXES
PEERS = [set().union(*(h for h in HOUSES if i in h)) - {i} for i in range(81)]


def count_solutions(grid: list[int], limit: int = 2) -> tuple[int, list[int] | None]:
    grid = grid[:]
    found: list[list[int]] = []

    def options(i: int) -> list[int]:
        used = {grid[p] for p in PEERS[i]}
        return [d for d in range(1, 10) if d not in used]

    def search() -> None:
        if len(found) >= limit:
            return
        empties = [i for i in range(81) if grid[i] == 0]
        if not empties:
            found.append(grid[:])
            return
        cell = min(empties, key=lambda i: len(options(i)))
        for d in options(cell):
            grid[cell] = d
            search()
            grid[cell] = 0

    search()
    return len(found), (found[0] if found else None)


class Board:
    def __init__(self, grid: list[int]) -> None:
        self.grid = grid[:]
        self.cands: list[set[int]] = [set() for _ in range(81)]
        for i in range(81):
            if self.grid[i] == 0:
                self.cands[i] = set(range(1, 10)) - {self.grid[p] for p in PEERS[i]}

    def place(self, i: int, d: int) -> None:
        self.grid[i] = d
        self.cands[i] = set()
        for p in PEERS[i]:
            self.cands[p].discard(d)

    def remove(self, cells, digits) -> bool:
        changed = False
        for i in cells:
            if self.cands[i] & set(digits):
                self.cands[i] -= set(digits)
                changed = True
        return changed

    @property
    def solved(self) -> bool:
        return all(self.grid)

    def hidden_single(self) -> bool:
        for house in HOUSES:
            for d in range(1, 10):
                spots = [i for i in house if d in self.cands[i]]
                if len(spots) == 1:
                    self.place(spots[0], d)
                    return True
        return False

    def naked_single(self) -> bool:
        for i in range(81):
            if len(self.cands[i]) == 1:
                self.place(i, next(iter(self.cands[i])))
                return True
        return False

    def locked_candidates(self) -> bool:
        lines = ROWS + COLS
        for d in range(1, 10):
            for box in BOXES:
                spots = [i for i in box if d in self.cands[i]]
                if len(spots) < 2:
                    continue
                for line in lines:
                    if all(i in line for i in spots):
                        if self.remove([i for i in line if i not in box], [d]):
                            return True
            for line in lines:
                spots = [i for i in line if d in self.cands[i]]
                if len(spots) < 2:
                    continue
                for box in BOXES:
                    if all(i in box for i in spots):
                        if self.remove([i for i in box if i not in line], [d]):
                            return True
        return False

    def naked_subset(self, n: int) -> bool:
        for house in HOUSES:
            open_cells = [i for i in house if self.cands[i]]
            for combo in combinations(open_cells, n):
                digits = set().union(*(self.cands[i] for i in combo))
                if len(digits) == n:
                    if self.remove([i for i in open_cells if i not in combo], digits):
                        return True
        return False

    def hidden_subset(self, n: int) -> bool:
        for house in HOUSES:
            open_digits = [d for d in range(1, 10) if any(d in self.cands[i] for i in house)]
            for combo in combinations(open_digits, n):
                cells = [i for i in house if self.cands[i] & set(combo)]
                if len(cells) == n:
                    others = set(range(1, 10)) - set(combo)
                    if self.remove(cells, others):
                        return True
        return False

    def fish(self, n: int) -> bool:
        for base, cover in ((ROWS, COLS), (COLS, ROWS)):
            for d in range(1, 10):
                lines = [
                    line for line in base
                    if 2 <= sum(d in self.cands[i] for i in line) <= n
                ]
                for combo in combinations(lines, n):
                    base_cells = {i for line in combo for i in line if d in self.cands[i]}
                    crossing = [c for c in cover if base_cells & set(c)]
                    if len(crossing) == n:
                        targets = [i for c in crossing for i in c if i not in base_cells]
                        if self.remove(targets, [d]):
                            return True
        return False

    def xy_wing(self) -> bool:
        bivalue = [i for i in range(81) if len(self.cands[i]) == 2]
        for pivot in bivalue:
            wings = [i for i in bivalue if i in PEERS[pivot]]
            for a, b in combinations(wings, 2):
                shared = self.cands[a] & self.cands[b]
                if len(shared) != 1 or shared & self.cands[pivot]:
                    continue
                if self.cands[a] | self.cands[b] != self.cands[pivot] | shared:
                    continue
                if self.remove((PEERS[a] & PEERS[b]) - {pivot}, shared):
                    return True
        return False


LADDER = [
    ("hidden single", lambda b: b.hidden_single()),
    ("naked single", lambda b: b.naked_single()),
    ("locked candidates", lambda b: b.locked_candidates()),
    ("naked pair", lambda b: b.naked_subset(2)),
    ("hidden pair", lambda b: b.hidden_subset(2)),
    ("naked triple", lambda b: b.naked_subset(3)),
    ("hidden triple", lambda b: b.hidden_subset(3)),
    ("x-wing", lambda b: b.fish(2)),
    ("xy-wing", lambda b: b.xy_wing()),
    ("naked quad", lambda b: b.naked_subset(4)),
    ("swordfish", lambda b: b.fish(3)),
]


def grade(grid: list[int]) -> tuple[Counter, bool, int]:
    board = Board(grid)
    used: Counter = Counter()
    while not board.solved:
        for name, step in LADDER:
            if step(board):
                used[name] += 1
                break
        else:
            break
    return used, board.solved, sum(1 for v in board.grid if v == 0)


def parse(line: str) -> tuple[str, list[int]]:
    name, _, cells = line.rpartition(":")
    cells = "".join(ch for ch in cells if ch in ".0123456789")
    if len(cells) != 81:
        raise ValueError(f"{name or 'grid'}: expected 81 cells, got {len(cells)}")
    return name.strip() or "grid", [0 if ch in ".0" else int(ch) for ch in cells]


def show(grid: list[int]) -> str:
    return "\n".join(" ".join(str(v or ".") for v in grid[r * 9 : r * 9 + 9]) for r in range(9))


def main(path: str) -> None:
    order = [name for name, _ in LADDER]
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        name, grid = parse(line)
        solutions, solution = count_solutions(grid)
        print(f"== {name}")
        print(f"givens: {sum(1 for v in grid if v)}   solutions: {'1' if solutions == 1 else solutions or 'none'}")
        if solutions != 1:
            continue
        print(show(solution))
        used, solved, left = grade(grid)
        hardest = max(used, key=order.index) if used else "-"
        print(f"hardest technique: {hardest}" + ("" if solved else f"   STALLED with {left} cells open"))
        for technique in order:
            if used[technique]:
                print(f"  {technique}: {used[technique]}")
        print()


if __name__ == "__main__":
    main(sys.argv[1])
