# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Defines the types that the modules share.

As in any Python type, `float` includes `int` and `bool`.
"""

import json
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Literal, TypeAlias, TypedDict, cast

# A value that is not blank.
Value: TypeAlias = str | float
# None is an argument that is omitted.
CellValue: TypeAlias = Value | None
Row: TypeAlias = tuple[CellValue, ...]
Range: TypeAlias = tuple[Row, ...]
# What Calc passes for an argument.
Argument: TypeAlias = CellValue | Range
# What the add-in returns to Calc.
Rows: TypeAlias = tuple[tuple[Value, ...], ...]

# What a function returns: a value, a column or a table.
Result: TypeAlias = Value | Sequence[Value] | Sequence[Sequence[Value]]

# The parameters of a function depend on its signature. They are not known here,
# and test_types.py checks them.
Implementation: TypeAlias = Callable[..., Result]
RowCount: TypeAlias = Callable[..., float]

# A latitude and longitude.
Point: TypeAlias = tuple[float, float]
Ring: TypeAlias = list[Point]
# The outline, then any holes.
Polygon: TypeAlias = list[Ring]

IndexType: TypeAlias = Literal["cell", "edge", "vertex"]
ValueType: TypeAlias = Literal[
    IndexType, "number", "res", "int", "whole", "text", "any"
]
SetType: TypeAlias = Literal["cells", "ints"]


class _NamedParam(TypedDict):
    name: str
    optional: bool
    repeating: bool


class ValueParam(_NamedParam):
    """A parameter that takes one value."""

    type: ValueType


class CellsParam(_NamedParam):
    """A parameter that takes a set of cells."""

    type: Literal["cells"]


class IntsParam(_NamedParam):
    """A parameter that takes a set of numbers."""

    type: Literal["ints"]


SetParam: TypeAlias = CellsParam | IntsParam
Param: TypeAlias = ValueParam | SetParam


class Signature(TypedDict):
    """The name, parameters and result of a function."""

    name: str
    method: str
    shape: Literal["value", "column", "table"]
    params: list[Param]


class Signatures(TypedDict):
    """The contents of functions.json."""

    service: str
    interface: str
    functions: list[Signature]


def read_signatures(path: Path) -> Signatures:
    """Reads functions.json, which libreoffice/generate.ts writes."""
    return cast(Signatures, json.loads(path.read_text("utf-8")))
