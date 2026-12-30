# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Tests the type annotations that a type checker cannot.

The runtime calls each function with the arguments that functions.json
describes, and h3-py has no type annotations of its own.
"""

import inspect
import math
import runpy
import unittest
from collections.abc import Callable, Iterable
from types import FunctionType
from typing import get_type_hints

from test_runtime import ROOT, SIGNATURES

import h3
from h3_spreadsheets import functions
from h3_spreadsheets.definition import Param, Value

# The functions in the stubs, by name.
STUBS = {
    name: value
    for name, value in runpy.run_path(str(ROOT / "libreoffice/stubs/h3.pyi")).items()
    if isinstance(value, FunctionType)
}

# The type that the runtime converts each parameter to.
TYPES = {
    "cell": str,
    "edge": str,
    "vertex": str,
    "text": str,
    "number": float,
    "res": int,
    "int": int,
    "whole": int,
    "any": Value,
    "cells": list[str],
    "ints": list[int],
}


def annotated(function: Callable[..., object]) -> Callable[..., object]:
    """Returns the function in the stubs for one from h3-py."""
    name = getattr(function, "__name__", "")
    return STUBS[name] if getattr(h3, name, None) is function else function


def accepts(annotation: object, param: Param) -> bool:
    """Checks that an annotation allows what the runtime passes."""
    expected = TYPES[param["type"]]
    # A set that is omitted is an empty list. Any other argument is None.
    if param["type"] == "cells" or param["type"] == "ints":
        return annotation in (expected, Iterable[str])
    if param["optional"]:
        return annotation == expected | None
    return annotation in (expected, expected | None)


class TypesTest(unittest.TestCase):
    def test_implementations_match_the_signatures(self) -> None:
        for table in (functions.IMPLEMENTATIONS, functions.SIZES, functions.ESTIMATES):
            for signature in SIGNATURES:
                function = table.get(signature["name"])
                # Python's own functions have no annotations at run time.
                if function is None or function in (math.radians, math.degrees):
                    continue
                with self.subTest(signature["name"]):
                    function = annotated(function)
                    hints = get_type_hints(function)
                    names = list(inspect.signature(function).parameters)
                    for name, param in zip(names, signature["params"], strict=False):
                        self.assertTrue(accepts(hints[name], param), name)
                    self.assertGreaterEqual(len(names), len(signature["params"]))

    def test_results_match_the_signatures(self) -> None:
        for signature in SIGNATURES:
            function = functions.IMPLEMENTATIONS[signature["name"]]
            if function in (math.radians, math.degrees):
                continue
            with self.subTest(signature["name"]):
                result = get_type_hints(annotated(function))["return"]
                self.assertEqual(
                    result in (str, int, float, bool), signature["shape"] == "value"
                )

    def test_stubs_match_h3(self) -> None:
        for name, stub in STUBS.items():
            with self.subTest(name):
                expected = inspect.signature(getattr(h3, name)).parameters.values()
                actual = inspect.signature(stub).parameters.values()
                self.assertEqual(
                    [(param.name, param.kind) for param in actual],
                    [(param.name, param.kind) for param in expected],
                )


if __name__ == "__main__":
    unittest.main()
