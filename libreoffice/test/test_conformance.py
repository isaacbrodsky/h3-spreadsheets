# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Compares the Python functions with the ones in Google Sheets and Excel.

It runs the calls that the tests in `test` made, which are in
dist/libreoffice/calls, and compares the results. See DEVELOPMENT.md for how
to record them.
"""

import json
import math
import re
import unittest
from collections.abc import Iterable, Iterator
from typing import Literal, TypeAlias, TypedDict, cast

from test_runtime import BUILT, SIGNATURES, call

from h3_spreadsheets.definition import Argument, CellValue, Value
from h3_spreadsheets.runtime import H3FunctionError

# An argument or result, as the Node tests write it in JSON.
Omitted: TypeAlias = dict[Literal["omitted"], Literal[True]]
RecordedArg: TypeAlias = CellValue | list[list[CellValue]] | Omitted
RecordedResult: TypeAlias = Value | list[list[Value]]

CALLS = BUILT.parent / "calls"
PARAMS = {signature["name"]: signature["params"] for signature in SIGNATURES}
SHAPES = {signature["name"]: signature["shape"] for signature in SIGNATURES}
NUMBER = re.compile(r"(-?\d+\.\d+)")


class Recorded(TypedDict):
    """A call that the Node tests made. The result is None if it failed."""

    name: str
    args: list[RecordedArg]
    result: RecordedResult | None


def flat(args: Iterable[RecordedArg]) -> Iterator[CellValue]:
    """Yields every value in the arguments."""
    for arg in args:
        if isinstance(arg, list):
            for row in arg:
                yield from row
        elif not isinstance(arg, dict):
            yield arg


def calc_value(value: CellValue) -> Value:
    """Converts a value to the one that Calc passes. A blank is empty text."""
    if value is None:
        return ""
    return value if isinstance(value, str) else float(value)


def to_calc(arg: RecordedArg) -> Argument:
    """Converts an argument to the value that Calc passes."""
    if isinstance(arg, dict):
        return None
    if isinstance(arg, list):
        return tuple(tuple(calc_value(value) for value in row) for row in arg)
    return calc_value(arg)


def calc_args(name: str, args: list[RecordedArg]) -> list[Argument] | None:
    """Converts the arguments to those that Calc passes, or None if it cannot."""
    params = PARAMS.get(name)
    if params is None:
        return None
    # Calc refuses extra arguments itself.
    repeating = bool(params) and params[-1]["repeating"]
    if len(args) > len(params) and not repeating:
        return None
    # Calc's ranges are rectangles with cells in them.
    for arg in args:
        if isinstance(arg, list) and (
            not arg or not arg[0] or len({len(row) for row in arg}) > 1
        ):
            return None
    # Calc passes TRUE and FALSE as numbers, and 0 in place of text is blank.
    if any(isinstance(v, bool) or (v == 0 and v != "") for v in flat(args)):
        for param, arg in zip(params, args, strict=False):
            values = list(flat([arg]))
            text = param["type"] in ("cell", "edge", "vertex", "text", "cells")
            if any(isinstance(v, bool) for v in values) or (text and 0 in values):
                return None
    # Calc passes every parameter, and None for one that is omitted.
    given = [to_calc(arg) for arg in args]
    if not repeating:
        given += [None] * (len(params) - len(given))
    return given


def sort_polygons(text: str) -> str:
    """Puts the polygons of a multipolygon in one order.

    H3 sorts them by area, and the order of polygons with the same area depends
    on the platform.
    """
    for start, separator, end in (
        ("MULTIPOLYGON(((", ")),((", ")))"),
        ('{"type":"MultiPolygon","coordinates":[[[[', "]]],[[[", "]]]]}"),
    ):
        if text.startswith(start) and text.endswith(end):
            polygons = text[len(start) : -len(end)].split(separator)
            return start + separator.join(sorted(polygons)) + end
    return text


def rows_of(result: RecordedResult) -> list[list[Value]]:
    return result if isinstance(result, list) else [[result]]


def same(actual: CellValue, expected: Value) -> bool:
    """Compares values.

    h3-js and h3-py can differ in the last digits. Their tables of average
    edge lengths have about 9 digits.
    """
    if isinstance(expected, str):
        if not isinstance(actual, str):
            return False
        a = NUMBER.split(sort_polygons(actual))
        e = NUMBER.split(sort_polygons(expected))
        return len(a) == len(e) and all(
            math.isclose(float(x), float(y), rel_tol=1e-12) if i % 2 else x == y
            for i, (x, y) in enumerate(zip(a, e, strict=True))
        )
    return isinstance(actual, float) and math.isclose(
        actual, float(expected), rel_tol=1e-8, abs_tol=1e-12
    )


class ConformanceTest(unittest.TestCase):
    def test_recorded_calls(self) -> None:
        lines = {
            line
            for file in CALLS.glob("*.jsonl")
            for line in file.read_text("utf-8").splitlines()
        }
        self.assertTrue(lines, "No calls are recorded in %s" % CALLS)
        compared = set()
        for line in sorted(lines):
            recorded = cast(Recorded, json.loads(line))
            name, expected = recorded["name"], recorded["result"]
            args = calc_args(name, recorded["args"])
            if args is None:
                continue
            with self.subTest(name, args=str(recorded["args"])[:300]):
                if expected is None:
                    with self.assertRaises(H3FunctionError):
                        call(name, *args)
                    continue
                compared.add(name)
                actual, expected = list(call(name, *args)), rows_of(expected)
                self.assertEqual(
                    [len(row) for row in actual], [len(row) for row in expected]
                )
                if SHAPES[name] == "column":
                    # Most of these are in no particular order.
                    actual, expected = sorted(actual), sorted(expected)
                if name == "GRID_DISK_DISTANCES":
                    # The rows are only in order of distance.
                    distances = [row[-1] for row in actual]
                    self.assertEqual(distances, sorted(distances))
                    actual, expected = sorted(actual), sorted(expected)
                for actual_row, expected_row in zip(actual, expected, strict=True):
                    for a, e in zip(actual_row, expected_row, strict=True):
                        self.assertTrue(same(a, e), "%r is not %r" % (a, e))
        # Each function has a call that gave a result.
        self.assertEqual(compared, set(PARAMS))


if __name__ == "__main__":
    unittest.main()
