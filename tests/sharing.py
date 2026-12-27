"""Let one long loop over the library run as several processes (see tools/run_tests.py).

Run directly, a test decorated with ``splits`` covers everything. The parallel
runner starts it N times, each with its own share of the items.
"""
from __future__ import annotations

import os

SHARE_ENV = "VIDEOGENOME_TEST_SHARE"


def splits(parts: int):
    def mark(test):
        test.splits = parts
        return test
    return mark


def share(items) -> list:
    """This process's items: all of them unless the runner asked for part ``i/n``."""
    index, _, parts = os.environ.get(SHARE_ENV, "0/1").partition("/")
    return list(items)[int(index)::int(parts)]
