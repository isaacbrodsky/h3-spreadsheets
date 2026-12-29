# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Tests the Python runtime without LibreOffice.

It uses the h3-py and functions.json of the extension in dist/libreoffice/h3,
so build that first.
"""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BUILT = ROOT / "dist/libreoffice/h3"
sys.path.insert(0, str(BUILT / "pythonpath"))

from h3_spreadsheets.definition import Argument, Rows, read_signatures  # noqa: E402
from h3_spreadsheets.target import current_target  # noqa: E402

sys.path.insert(0, str(BUILT / "lib" / current_target()))

import h3  # noqa: E402
from h3_spreadsheets import functions  # noqa: E402
from h3_spreadsheets.runtime import H3FunctionError  # noqa: E402

CELL = "8928308280fffff"
SIGNATURES = read_signatures(BUILT / "functions.json")["functions"]
runtime = functions.create_runtime(SIGNATURES)


def call(name: str, *args: Argument) -> Rows:
    return runtime.call(name, args)


class RuntimeTest(unittest.TestCase):
    def assert_fails(self, message: str, name: str, *args: Argument) -> None:
        with self.assertRaises(H3FunctionError) as caught:
            call(name, *args)
        self.assertEqual(str(caught.exception), "H3_%s: %s" % (name, message))

    def test_every_function_is_implemented(self) -> None:
        names = {signature["name"] for signature in SIGNATURES}
        self.assertEqual(names, set(functions.IMPLEMENTATIONS))
        self.assertLessEqual(set(functions.SIZES) | set(functions.ESTIMATES), names)

    def test_h3_version(self) -> None:
        h3js = (ROOT / "node_modules/h3-js/H3_VERSION").read_text("utf-8").strip()
        self.assertEqual(h3.versions()["c"], h3js, "h3-py and h3-js have different H3")

    def test_ranges(self) -> None:
        lats, lngs = ((37.7759,), (0.0,)), ((-122.418,), (0.0,))
        self.assertEqual(
            call("LATLNG_TO_CELL", lats, lngs, 9.0), ((CELL,), ("89754e64993ffff",))
        )
        # A range of one cell is a single value.
        self.assertEqual(
            call("LATLNG_TO_CELL", ((37.7759,),), ((-122.418,),), 9.0), ((CELL,),)
        )
        self.assert_fails(
            "ranges must be the same size", "LATLNG_TO_CELL", lats, (lngs[0] * 2,), 9.0
        )
        self.assert_fails(
            "row 2: lat must be a number", "LATLNG_TO_CELL", ((1.0,), ("x",)), 0.0, 9.0
        )
        self.assert_fails(
            "row 1, column 2: lat must be a number",
            "LATLNG_TO_CELL",
            ((1.0, "x"),),
            0.0,
            9.0,
        )
        self.assert_fails(
            "the result has 100001 rows, more than the limit of 100000",
            "LATLNG_TO_CELL",
            ((0.0,),) * 100001,
            0.0,
            9.0,
        )

    def test_blanks(self) -> None:
        self.assertEqual(call("LATLNG_TO_CELL", "", 0.0, 9.0), (("",),))
        # A blank in a range gives a blank in the same place.
        self.assertEqual(
            call("LATLNG_TO_CELL", ((37.7759,), ("",)), -122.418, 9.0), ((CELL,), ("",))
        )
        # Calc passes a reference to one blank cell as 0.
        self.assertEqual(call("GRID_DISK", 0.0, 1.0), (("",),))
        self.assertEqual(call("CELL_TO_LATLNG", 0.0), (("",),))
        self.assertEqual(call("COMPACT_CELLS", 0.0), (("",),))
        self.assertEqual(call("COMPACT_CELLS", ((CELL,), ("",))), ((CELL,),))
        self.assertEqual(
            call("CONSTRUCT_CELL", 20.0, ((0.0, "", 6.0, 0.0),)),
            (("832830fffffffff",),),
        )

    def test_omitted_arguments(self) -> None:
        self.assert_fails("k is required", "GRID_DISK", CELL, None)
        self.assert_fails("cells is required", "COMPACT_CELLS", None)
        self.assertEqual(call("CONSTRUCT_CELL", 4.0), (("8009fffffffffff",),))

    def test_indexes(self) -> None:
        self.assertEqual(call("GRID_DISK", " 08928308280FFFFF ", 0.0), ((CELL,),))
        self.assert_fails('origin is not a valid H3 cell: "zz"', "GRID_DISK", "zz", 1.0)
        self.assert_fails(
            'origin must be an H3 cell as text, such as "8928308280fffff"',
            "GRID_DISK",
            5.0,
            1.0,
        )
        self.assert_fails(
            'edge is not a valid H3 directed edge: "%s"' % CELL,
            "DIRECTED_EDGE_TO_CELLS",
            CELL,
        )
        self.assert_fails(
            'cells contains "%s" more than once' % CELL,
            "CELLS_TO_MULTI_POLYGON_WKT",
            ((CELL,), (CELL,)),
        )
        self.assert_fails(
            "origin must be a single value, not a range",
            "GRID_DISK",
            ((CELL,), (CELL,)),
            1.0,
        )

    def test_numbers(self) -> None:
        self.assert_fails("res must be a whole number", "LATLNG_TO_CELL", 0.0, 0.0, 1.5)
        self.assert_fails(
            "Resolution argument was outside of acceptable range",
            "LATLNG_TO_CELL",
            0.0,
            0.0,
            16.0,
        )
        self.assert_fails("k is out of range: 2147483648", "GRID_DISK", CELL, 2.0**31)

    def test_h3_errors(self) -> None:
        self.assert_fails("H3DeletedDigitError", "CONSTRUCT_CELL", 4.0, 1.0)
        with self.assertRaises(H3FunctionError):
            call("GRID_DISK", CELL, -1000.0)

    def test_disk_that_is_too_large(self) -> None:
        self.assertEqual(len(call("GRID_DISK", CELL, 182.0)), 99919)
        self.assert_fails(
            "the result has 101017 rows, more than the limit of 100000",
            "GRID_DISK",
            CELL,
            183.0,
        )


if __name__ == "__main__":
    unittest.main()
