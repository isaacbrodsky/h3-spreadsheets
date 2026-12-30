# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Installs the extension in LibreOffice and runs formulas in Calc.

The formulas include every example in docs/api. This needs a Python with the `uno` module.

Set LIBREOFFICE_PROGRAM to the directory of the soffice and unopkg commands if
they are not on the PATH.

LibreOffice does not let root install an extension for one user, so as root
this installs it for all users, and then removes it.
"""

import math
import os
import re
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from typing import ClassVar

import uno
from com.sun.star.beans import PropertyValue
from com.sun.star.connection import NoConnectException
from com.sun.star.frame import XDesktop
from com.sun.star.sheet import XSpreadsheet, XSpreadsheetDocument
from com.sun.star.uno import XComponentContext

from test_runtime import SIGNATURES

ROOT = Path(__file__).resolve().parents[2]
BUILT = ROOT / "dist/libreoffice"
IDENTIFIER = "com.isaacbrodsky.h3spreadsheets"
NAMES = ["H3_" + signature["name"] for signature in SIGNATURES]
CELL = "8928308280fffff"
SHARED = ["--shared"] if hasattr(os, "geteuid") and os.geteuid() == 0 else []


def command(name: str) -> str:
    """Returns the path of one of LibreOffice's commands."""
    if sys.platform == "win32" and name == "unopkg":
        # The .exe does not write to the console.
        name = "unopkg.com"
    return os.path.join(os.environ.get("LIBREOFFICE_PROGRAM", ""), name)


def to_calc(formula: str) -> str:
    """Converts a formula in the documentation to the syntax of Calc's API."""
    result: list[str] = []
    in_array = False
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
        result.append(part)
    return "".join(result)


def examples() -> list[tuple[str, list[str]]]:
    """Lists the examples of each function, as (formula, result lines)."""
    found: list[tuple[str, list[str]]] = []
    for page in sorted((ROOT / "docs/api").glob("*.md")):
        for section in page.read_text("utf-8").split("\n## ")[1:]:
            for block in re.findall(r"```formula\n(.*?)```", section, re.S):
                for line in block.splitlines():
                    if line.startswith("="):
                        found.append((line, []))
                    elif line.strip():
                        found[-1][1].append(line)
    return found


class CalcTest(unittest.TestCase):
    dir: ClassVar[Path]
    context: ClassVar[XComponentContext]
    desktop: ClassVar[XDesktop]
    document: XSpreadsheetDocument
    sheet: XSpreadsheet

    @classmethod
    def setUpClass(cls) -> None:
        temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        cls.addClassCleanup(temp.cleanup)
        cls.dir = Path(temp.name)
        profile = "-env:UserInstallation=" + (cls.dir / "profile").as_uri()

        def unopkg(*args: str) -> None:
            subprocess.run(
                [command("unopkg"), *args, *SHARED, profile],
                check=True,
                timeout=300,
            )

        # Registered first, to clean up after a failed install.
        cls.addClassCleanup(
            subprocess.run,
            [command("unopkg"), "remove", *SHARED, IDENTIFIER, profile],
            timeout=300,
        )
        unopkg("add", str(BUILT / "h3.oxt"))

        pipe = "pipe,name=h3test%d;urp" % os.getpid()
        office = subprocess.Popen(
            [
                command("soffice"),
                "--headless",
                "--norestore",
                profile,
                "--accept=%s;" % pipe,
            ]
        )
        cls.addClassCleanup(office.wait, 30)
        cls.addClassCleanup(office.terminate)
        local = uno.getComponentContext()
        resolver = local.ServiceManager.createInstanceWithContext(
            "com.sun.star.bridge.UnoUrlResolver", local
        )
        deadline = time.monotonic() + 120
        while True:
            try:
                context = resolver.resolve("uno:%s;StarOffice.ComponentContext" % pipe)
                break
            except NoConnectException:
                if time.monotonic() > deadline:
                    raise
                time.sleep(0.2)
        cls.context = context
        cls.desktop = context.ServiceManager.createInstanceWithContext(
            "com.sun.star.frame.Desktop", context
        )
        cls.addClassCleanup(cls.desktop.terminate)

    def test_description(self) -> None:
        manager = self.context.getValueByName(
            "/singletons/com.sun.star.deployment.ExtensionManager"
        )
        installed = manager.getExtensionsWithSameIdentifier(IDENTIFIER, "h3.oxt", None)
        (extension,) = filter(None, installed)
        self.assertEqual(extension.getDisplayName(), "H3 functions for Calc")
        self.assertEqual(
            extension.getDescription().strip(),
            (BUILT / "h3/description.txt").read_text("utf-8").strip(),
        )

    def open(self, url: str = "private:factory/scalc") -> XSpreadsheetDocument:
        hidden = PropertyValue()
        hidden.Name, hidden.Value = "Hidden", True
        document = self.desktop.loadComponentFromURL(url, "_blank", 0, (hidden,))
        self.addCleanup(document.close, True)
        return document

    def setUp(self) -> None:
        self.document = self.open()
        self.sheet = self.document.Sheets[0]

    def array(
        self, formula: str, rows: int, columns: int
    ) -> tuple[tuple[str | float | None, ...], ...]:
        """Returns the values of an array formula. A cell past its result is None."""
        area = self.sheet.getCellRangeByPosition(10, 0, 9 + columns, rows - 1)
        area.setArrayFormula(formula)
        data = area.getDataArray()
        area.clearContents(16)
        return data

    def value(self, formula: str) -> str | float | None:
        cell = self.sheet["J1"]
        cell.Formula = formula
        self.assertEqual(cell.getError(), 0, formula)
        return cell.getDataArray()[0][0]

    def error(self, formula: str) -> str:
        cell = self.sheet["J1"]
        cell.Formula = formula
        return cell.String

    def assert_shows(
        self, actual: str | float | None, expected: str, formula: str
    ) -> None:
        """Checks a value. See `same` in test_conformance.py for the tolerance."""
        # Calc has no type for TRUE and FALSE. They are numbers.
        expected = {"TRUE": "1", "FALSE": "0"}.get(expected, expected)
        if isinstance(actual, float):
            self.assertTrue(
                math.isclose(actual, float(expected), rel_tol=1e-8), formula
            )
        else:
            self.assertEqual(actual, expected, formula)

    def test_documented_examples(self) -> None:
        tested = set()
        for formula, expected in examples():
            with self.subTest(formula):
                tested.update(re.findall(r"H3_\w+", formula))
                calc = to_calc(formula)
                if not expected:
                    self.assertEqual(self.value(calc), "")
                    continue
                if expected[0].startswith("Error: "):
                    self.assertEqual(self.error(calc), "#VALUE!")
                    continue
                # A last line of ... stands for more rows.
                more = expected[-1] == "..."
                rows = [line.split(" | ") for line in expected if line != "..."]
                # One more row than expected, to see that the result ends. A
                # result of one cell fills the whole area.
                actual = self.array(calc, len(rows) + 1, len(rows[0]))
                if more:
                    self.assertNotIn(None, actual[-1], formula)
                elif len(rows) > 1:
                    self.assertEqual(set(actual[-1]), {None}, formula)
                actual = actual[: len(rows)]
                if len(rows[0]) == 1 and not more:
                    # Most of these are in no particular order.
                    actual, rows = sorted(actual), sorted(rows)
                for actual_row, row in zip(actual, rows, strict=True):
                    for a, e in zip(actual_row, row, strict=True):
                        self.assert_shows(a, e, formula)
        self.assertEqual(tested, set(NAMES))

    def test_compact_cells(self) -> None:
        # A range of cells, with blanks after them.
        self.sheet["A1:A7"].setArrayFormula('=H3_CELL_TO_CHILDREN("%s")' % CELL)
        self.assertEqual(self.value("=H3_COMPACT_CELLS(A1:A9)"), CELL)

    def test_references(self) -> None:
        self.sheet["A1:B3"].setDataArray(((37.7759, -122.418), ("", ""), (0.0, 0.0)))
        self.assertEqual(self.value("=H3_LATLNG_TO_CELL(A1;B1;9)"), CELL)
        self.assertEqual(
            self.array("=H3_LATLNG_TO_CELL(A1:A3;B1:B3;9)", 3, 1),
            ((CELL,), ("",), ("89754e64993ffff",)),
        )

    def test_blank_cells(self) -> None:
        # D1 is blank. For an index the result is blank, but Calc passes a
        # blank number as 0.
        self.assertEqual(self.value("=H3_GRID_DISK(D1;1)"), "")
        self.assertEqual(self.value("=H3_LATLNG_TO_CELL(D1;D1;9)"), "89754e64993ffff")
        # In a range, even of one cell, it is still blank.
        self.assertEqual(self.value("=H3_LATLNG_TO_CELL(D1:D1;D1:D1;9)"), "")

        # Text that is blank is omitted.
        self.assertEqual(
            self.value('=H3_CELL_AREA("%s";D1)' % CELL),
            self.value('=H3_CELL_AREA("%s")' % CELL),
        )

    def test_conditions(self) -> None:
        self.assertEqual(
            self.value('=IF(H3_IS_VALID_CELL("%s");"yes";"no")' % CELL), "yes"
        )
        self.assertEqual(self.value('=IF(H3_IS_VALID_CELL("x");"yes";"no")'), "no")

    def test_plain_formula_shows_the_first_value(self) -> None:
        self.assertEqual(self.value('=H3_GRID_DISK("%s";1)' % CELL), CELL)
        self.assertEqual(self.value('=ROWS(H3_GRID_DISK("%s";2))' % CELL), 19.0)

    def test_missing_argument(self) -> None:
        self.assertEqual(self.error('=H3_GRID_DISK("%s")' % CELL), "#VALUE!")

    def test_saved_files(self) -> None:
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
