"""Recount the recorded pass flags in the writing study.

Run with Python 3: python3 recount.py replies.json
This reads one local file. It neither runs the model nor grades the replies.
"""

import argparse
import json
from collections import Counter
from itertools import product
from pathlib import Path


ORDERS = ("question last", "answer last")
COLUMNS = ["task", "scope", "sentences", "model"] + [
    f"{order} + {state}"
    for order in ORDERS
    for state in ("both given", "one missing")
]


def recount(data):
    if data["columns"] != COLUMNS:
        raise ValueError("Unexpected columns or order")
    texts = data["texts"]
    if not isinstance(texts, list) or not all(isinstance(t, str) for t in texts):
        raise ValueError("Expected a list of reply texts")

    # Tasks 0 through 11 were reserved for development.
    unseen = set(product(range(12, 84), ("flat", "linked"), (1, 2), ("base", "tuned")))
    counts = {order: Counter() for order in ORDERS}
    for number, row in enumerate(data["rows"], 1):
        if not isinstance(row, list) or len(row) != len(COLUMNS):
            raise ValueError(f"Row {number} has the wrong shape")
        key = tuple(row[:4])
        if type(key[0]) is not int or type(key[2]) is not int or key not in unseen:
            raise ValueError(f"Duplicate or unexpected task and setting at row {number}")
        unseen.remove(key)

        flags = []
        for index, passed in row[4:]:
            if type(index) is not int or not 0 <= index < len(texts):
                raise ValueError(f"Invalid reply index at row {number}")
            if type(passed) is not int or passed not in (0, 1):
                raise ValueError(f"Invalid pass flag at row {number}")
            flags.append(passed)
        # The two scores in each pair belong to the same task and setting.
        counts["question last"][tuple(flags[:2])] += 1
        counts["answer last"][tuple(flags[2:])] += 1
    if unseen:
        raise ValueError(f"Missing {len(unseen)} task and setting combinations")
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("replies", type=Path, help="Local copy of replies.json")
    args = parser.parse_args()
    try:
        counts = recount(json.loads(args.replies.read_text(encoding="utf-8")))
    except (OSError, KeyError, TypeError, ValueError) as exc:
        parser.error(str(exc))

    for order, outcomes in counts.items():
        answer_only = outcomes[1, 0]
        ask_only = outcomes[0, 1]
        both = outcomes[1, 1]
        neither = outcomes[0, 0]
        print(f"{order.capitalize()} ({sum(outcomes.values())} pairs)")
        print(f"  Answer only {answer_only}, ask only {ask_only}, both {both}, neither {neither}")
        print(f"  Answer passes with both sources     {answer_only + both:3}")
        print(f"  Question passes with one missing    {ask_only + both:3}")
        print(f"  Pairs passing both checks           {both:3}")


if __name__ == "__main__":
    main()
