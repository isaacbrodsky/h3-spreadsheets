# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Installs the extension in LibreOffice and runs formulas in Calc.

The formulas are the examples in docs/api of the functions that the extension
has. This needs a Python with the `uno` module.

LibreOffice does not let root install an extension for one user, so as root
this installs it for all users, and then removes it.
"""

import json
import math
import os
import re
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

import uno
from com.sun.star.beans import PropertyValue
from com.sun.star.connection import NoConnectException

ROOT = Path(__file__).resolve().parents[2]
BUILT = ROOT / "dist/libreoffice"
IDENTIFIER = "com.isaacbrodsky.h3spreadsheets"
NAMES = [
    "H3_" + function["name"]
    for function in json.loads((BUILT / "h3/functions.json").read_text("utf-8"))[
        "functions"
    ]
]
CELL = "8928308280fffff"
SHARED = ["--shared"] if hasattr(os, "geteuid") and os.geteuid() == 0 else []


def to_calc(formula):
    """Converts a formula in the documentation to the syntax of Calc's API."""
    result, in_array = "", False
    for part in re.split(r'("[^"]*"|[{}])', formula):
        if part in ("{", "}"):
            in_array = part == "{"
        elif not part.startswith('"'):
            # Between arguments `;`. In an array, `;` in a row, `|` for rows.
            part = (
                part.replace(";", "|").replace(",", ";")
                if in_array
                else part.replace(",", ";")
            )
        result += part
    return result


def examples():
    """Lists the examples of each function, as (formula, result lines)."""
    found = []
    for page in sorted((ROOT / "docs/api").glob("*.md")):
        for section in page.read_text("utf-8").split("\n## ")[1:]:
            if section.split("\n", 1)[0] not in NAMES:
                continue
            for block in re.findall(r"```formula\n(.*?)```", section, re.S):
                for line in block.splitlines():
                    if line.startswith("="):
                        found.append((line, []))
                    elif line.strip():
                        found[-1][1].append(line)
    # Skip those that also call a function that the extension does not have.
    return [
        (formula, expected)
        for formula, expected in found
        if set(re.findall(r"H3_\w+", formula)) <= set(NAMES)
    ]


class CalcTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.dir = Path(temp.name)
        profile = "-env:UserInstallation=" + (cls.dir / "profile").as_uri()

        def unopkg(*args):
            subprocess.run(
                ["unopkg", *args, *SHARED, profile], check=True, timeout=60
            )

        # Registered first, to clean up after a failed install.
        cls.addClassCleanup(
            subprocess.run,
            ["unopkg", "remove", *SHARED, IDENTIFIER, profile],
            timeout=60,
        )
        unopkg("add", str(BUILT / "h3.oxt"))

        pipe = "pipe,name=h3test%d;urp" % os.getpid()
        office = subprocess.Popen(
            ["soffice", "--headless", "--norestore", profile, "--accept=%s;" % pipe]
        )
        cls.addClassCleanup(office.wait, 30)
        cls.addClassCleanup(office.terminate)
        local = uno.getComponentContext()
        resolver = local.ServiceManager.createInstanceWithContext(
            "com.sun.star.bridge.UnoUrlResolver", local
        )
        deadline = time.monotonic() + 45
        while True:
            try:
                context = resolver.resolve(
                    "uno:%s;StarOffice.ComponentContext" % pipe
                )
                break
            except NoConnectException:
                if time.monotonic() > deadline:
                    raise
                time.sleep(0.2)
        cls.desktop = context.ServiceManager.createInstanceWithContext(
            "com.sun.star.frame.Desktop", context
        )
        cls.addClassCleanup(cls.desktop.terminate)

    def open(self, url="private:factory/scalc"):
        hidden = PropertyValue()
        hidden.Name, hidden.Value = "Hidden", True
        document = self.desktop.loadComponentFromURL(url, "_blank", 0, (hidden,))
        self.addCleanup(document.close, True)
        return document

    def setUp(self):
        self.document = self.open()
        self.sheet = self.document.Sheets[0]

    def array(self, formula, rows, columns):
        """Returns the values of an array formula. A cell past its result is None."""
        area = self.sheet.getCellRangeByPosition(10, 0, 9 + columns, rows - 1)
        area.setArrayFormula(formula)
        data = area.getDataArray()
        area.clearContents(16)
        return data

    def value(self, formula):
        cell = self.sheet["J1"]
        cell.Formula = formula
        self.assertEqual(cell.getError(), 0, formula)
        return cell.getDataArray()[0][0]

    def error(self, formula):
        cell = self.sheet["J1"]
        cell.Formula = formula
        return cell.String

    def assert_shows(self, actual, expected, formula):
        """Checks a value. h3-js and h3-py can differ in the last digits."""
        if isinstance(actual, float):
            self.assertTrue(math.isclose(actual, float(expected)), formula)
        else:
            self.assertEqual(actual, expected, formula)

    def test_documented_examples(self):
        tested = set()
        for formula, expected in examples():
            with self.subTest(formula):
                tested.update(re.findall(r"H3_\w+", formula))
                calc = to_calc(formula)
                if expected[0].startswith("Error: "):
                    self.assertEqual(self.error(calc), "#VALUE!")
                    continue
                self.assertNotIn("...", expected)
                rows = [line.split(" | ") for line in expected]
                # One more row than expected, to see that the result ends. A
                # result of one cell fills the whole area.
                actual = self.array(calc, len(rows) + 1, len(rows[0]))
                if len(rows) > 1:
                    self.assertEqual(set(actual[-1]), {None}, formula)
                for actual_row, row in zip(actual, rows):
                    for a, e in zip(actual_row, row):
                        self.assert_shows(a, e, formula)
        # The only example of COMPACT_CELLS calls a function that is not
        # supported. It has its own test.
        self.assertEqual(tested, set(NAMES) - {"H3_COMPACT_CELLS"})

    def test_compact_cells(self):
        # The children of a cell, with a blank among them.
        digits = [None, *range(7)]
        for row, digit in enumerate(digits):
            if digit is not None:
                self.sheet.getCellByPosition(0, row).Formula = (
                    "=H3_CONSTRUCT_CELL(20;0;%d)" % digit
                )
        self.assertEqual(
            self.value("=H3_COMPACT_CELLS(A1:A8)"),
            self.value("=H3_CONSTRUCT_CELL(20;0)"),
        )

    def test_references(self):
        self.sheet["A1:B3"].setDataArray(((37.7759, -122.418), ("", ""), (0.0, 0.0)))
        self.assertEqual(self.value("=H3_LATLNG_TO_CELL(A1;B1;9)"), CELL)
        self.assertEqual(
            self.array("=H3_LATLNG_TO_CELL(A1:A3;B1:B3;9)", 3, 1),
            ((CELL,), ("",), ("89754e64993ffff",)),
        )

    def test_blank_cells(self):
        # D1 is blank. For an index the result is blank, but Calc passes a
        # blank number as 0.
        self.assertEqual(self.value("=H3_GRID_DISK(D1;1)"), "")
        self.assertEqual(self.value("=H3_LATLNG_TO_CELL(D1;D1;9)"), "89754e64993ffff")

    def test_plain_formula_shows_the_first_value(self):
        self.assertEqual(self.value('=H3_GRID_DISK("%s";1)' % CELL), CELL)
        self.assertEqual(self.value('=ROWS(H3_GRID_DISK("%s";2))' % CELL), 19.0)

    def test_missing_argument(self):
        self.assertEqual(self.error('=H3_GRID_DISK("%s")' % CELL), "#VALUE!")

    def test_saved_files(self):
        self.sheet["A1"].Formula = "=H3_LATLNG_TO_CELL(37.7759;-122.418;9)"
        for extension, name in (
            ("ods", "calc8"),
            ("xlsx", "Calc MS Excel 2007 XML"),
        ):
            with self.subTest(extension):
                url = (self.dir / ("saved." + extension)).as_uri()
                output = PropertyValue()
                output.Name, output.Value = "FilterName", name
                self.document.storeToURL(url, (output,))
                document = self.open(url)
                document.calculateAll()
                self.assertEqual(document.Sheets[0]["A1"].String, CELL)


if __name__ == "__main__":
    unittest.main()
