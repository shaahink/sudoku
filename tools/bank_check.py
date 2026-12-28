"""Grade a sample of the public bank with the calibration grader and compare.

    python -I bank_check.py <tools dir holding grade.py> <hard.txt> <per value> <unique sample>
"""
import sys
from collections import Counter, defaultdict

sys.path.insert(0, sys.argv[1])
import grade as g  # noqa: E402

VALUES = ["2.5", "2.6", "2.8", "3.0", "3.2", "3.4", "3.6", "3.8", "4.0", "4.2", "4.4"]
ORDER = [name for name, _ in g.LADDER]
FIRST_FIVE = set(ORDER[:5])
SINGLES = {"hidden single", "naked single"}


def main(bank: str, per_value: int, unique_sample: int) -> None:
    picked = defaultdict(list)
    with open(bank, encoding="ascii") as handle:
        for line in handle:
            parts = line.split()
            if len(parts) != 3 or parts[2] not in VALUES:
                continue
            if len(picked[parts[2]]) < per_value:
                picked[parts[2]].append(parts[1])
            if all(len(picked[v]) >= per_value for v in VALUES):
                break

    checked = not_unique = 0
    for value in VALUES:
        hardest = Counter()
        skill_steps = Counter()
        pair_steps = Counter()
        givens = []
        stalled = 0
        in_five = 0
        hidden_singles = []
        for text in picked[value]:
            grid = [int(ch) for ch in text]
            if checked < unique_sample:
                checked += 1
                if g.count_solutions(grid)[0] != 1:
                    not_unique += 1
            used, solved, _ = g.grade(grid)
            if not solved:
                stalled += 1
                continue
            top = max(used, key=ORDER.index)
            hardest[top] += 1
            if set(used) <= FIRST_FIVE:
                in_five += 1
                skill = sum(n for name, n in used.items() if name not in SINGLES)
                skill_steps[min(skill, 6)] += 1
                pair_steps[min(used["naked pair"] + used["hidden pair"], 4)] += 1
                hidden_singles.append(used["hidden single"])
                givens.append(sum(1 for v in grid if v))
        total = len(picked[value])
        print(f"== published {value}: {total} sampled, {stalled} stalled, {in_five} solved within the first five techniques")
        print("   hardest:", ", ".join(f"{name} {hardest[name]}" for name in ORDER if hardest[name]))
        if in_five:
            print("   non-single steps (first-five puzzles; 6 = six or more):",
                  ", ".join(f"{k}:{skill_steps[k]}" for k in sorted(skill_steps)))
            print("   pair steps (4 = four or more):", ", ".join(f"{k}:{pair_steps[k]}" for k in sorted(pair_steps)))
            print(f"   mean hidden singles {sum(hidden_singles) / len(hidden_singles):.1f}, mean givens {sum(givens) / len(givens):.1f}")
    print(f"uniqueness: {checked} checked by brute force, {not_unique} without exactly one solution")


if __name__ == "__main__":
    main(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
