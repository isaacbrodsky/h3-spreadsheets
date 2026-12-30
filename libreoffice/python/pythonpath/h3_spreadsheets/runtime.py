# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Checks and converts arguments, and applies functions to ranges.

It behaves like core/runtime.ts and core/types.ts, except where Calc differs:

- Calc passes a reference to one blank cell as the number 0. For an H3 index or
  text, which is never a number, 0 is treated as blank. For a number, 0 is 0.
- Calc passes TRUE and FALSE as 1 and 0, and takes them as results the same way.
- Every result is a range. A single value is a range of one cell.
"""

import math
import re
from collections.abc import Callable, Mapping, Sequence
from functools import partial
from typing import TypeAlias

from .definition import (
    Argument,
    CellValue,
    Implementation,
    IndexType,
    Result,
    RowCount,
    Rows,
    SetParam,
    SetType,
    Signature,
    Value,
    ValueParam,
    ValueType,
)

# Converts an argument that is not blank. The name is for error messages.
_Converter: TypeAlias = Callable[[str, Value], Value]

PREFIX = "H3_"
MAX_ROWS = 100000
MAX_TEXT_LENGTH = 32767
MAX_INT = 2**31 - 1

# Estimates are inexact. A result is refused if its estimate is more than the
# limit times this.
ESTIMATE_MARGIN = 1.5

# Maps each set type to the type of its values.
SET_TYPES: dict[SetType, ValueType] = {"cells": "cell", "ints": "int"}

# The types whose values are never numbers.
TEXT_TYPES: tuple[ValueType, ...] = ("cell", "edge", "vertex", "text")

BLANK = ""

_KINDS: dict[IndexType, str] = {
    "cell": "cell",
    "edge": "directed edge",
    "vertex": "vertex",
}
_EXAMPLES: dict[IndexType, str] = {
    "cell": "8928308280fffff",
    "edge": "115283473fffffff",
    "vertex": "22528340bfffffff",
}


# Defer conversion until we know that no required argument is blank.
# None marks a blank required argument.
_Prepared: TypeAlias = Callable[[], object] | None


_HEX = re.compile(r"[0-9a-f]{1,16}")


class H3FunctionError(Exception):
    """An error in how a function is used."""


def canonical(text: str) -> str:
    """Converts an index to the form H3 writes.

    That is lower case, without leading zeros. Text that is not hexadecimal
    becomes an empty string, which is not a valid index.
    """
    index = text.strip().lower().lstrip("0")
    return index if _HEX.fullmatch(index) else ""


def _not_blank(value: CellValue, value_type: ValueType) -> Value | None:
    """Returns a value, or None if it is blank."""
    if value == "" or (value_type in TEXT_TYPES and value == 0):
        return None
    return value


def _unwrap(arg: Argument) -> Argument:
    """Returns the value of a range of one cell, or any other argument as it is."""
    if isinstance(arg, tuple) and len(arg) == 1 and len(arg[0]) == 1:
        return arg[0][0]
    return arg


def _number(name: str, value: Value) -> float:
    if not isinstance(value, (int, float)) or not math.isfinite(value):
        raise H3FunctionError("%s must be a number" % name)
    return value


def _whole(name: str, value: Value) -> int:
    if not isinstance(value, (int, float)) or not float(value).is_integer():
        raise H3FunctionError("%s must be a whole number" % name)
    return int(value)


def _res(name: str, value: Value) -> int:
    res = _whole(name, value)
    if not 0 <= res <= 15:
        raise H3FunctionError("Resolution argument was outside of acceptable range")
    return res


def _int(name: str, value: Value) -> int:
    number = _whole(name, value)
    if abs(number) > MAX_INT:
        raise H3FunctionError("%s is out of range: %d" % (name, number))
    return number


def _text(name: str, value: Value) -> str:
    if not isinstance(value, str):
        raise H3FunctionError("%s must be text" % name)
    return value


def _any(name: str, value: Value) -> Value:
    return value


def _index(kind: IndexType, is_valid: Callable[[str], bool]) -> _Converter:
    """Makes a converter for one kind of H3 index."""

    def convert(name: str, value: Value) -> str:
        if not isinstance(value, str):
            raise H3FunctionError(
                '%s must be an H3 %s as text, such as "%s"'
                % (name, _KINDS[kind], _EXAMPLES[kind])
            )
        text = canonical(value)
        if not text or not is_valid(text):
            raise H3FunctionError(
                '%s is not a valid H3 %s: "%s"' % (name, _KINDS[kind], value)
            )
        return text

    return convert


def _message(error: Exception) -> str:
    # Some h3-py errors have no message. The name of their class describes them.
    return str(error) or type(error).__name__


def _check_rows(count: float) -> None:
    if count > MAX_ROWS:
        raise H3FunctionError(
            "the result has %d rows, more than the limit of %d" % (count, MAX_ROWS)
        )


def _check_value(value: object) -> Value:
    if isinstance(value, str):
        # This is Excel's limit. Calc's is higher.
        if len(value) > MAX_TEXT_LENGTH:
            raise H3FunctionError(
                "the result has %d characters, more than the limit of %d"
                % (len(value), MAX_TEXT_LENGTH)
            )
        return value
    if not isinstance(value, (int, float)) or not math.isfinite(value):
        raise H3FunctionError("the result is not a number")
    # Calc's numbers are double-precision, and TRUE is 1.
    return float(value)


class Runtime:
    """Runs functions.

    `signatures` are those in functions.json. `is_valid` has a check for each
    kind of H3 index.
    """

    def __init__(
        self,
        signatures: Sequence[Signature],
        implementations: Mapping[str, Implementation],
        sizes: Mapping[str, RowCount],
        estimates: Mapping[str, RowCount],
        is_valid: Mapping[IndexType, Callable[[str], bool]],
    ) -> None:
        self._functions = {function["name"]: function for function in signatures}
        self._implementations = implementations
        self._sizes = sizes
        self._estimates = estimates
        self._converters: dict[ValueType, _Converter] = {
            "cell": _index("cell", is_valid["cell"]),
            "edge": _index("edge", is_valid["edge"]),
            "vertex": _index("vertex", is_valid["vertex"]),
            "number": _number,
            "res": _res,
            "int": _int,
            "whole": _whole,
            "text": _text,
            "any": _any,
        }

    def call(self, name: str, args: Sequence[Argument]) -> Rows:
        """Runs a function and returns a tuple of rows."""
        function = self._functions[name]
        params = function["params"]
        values = [p for p in params if p["type"] != "cells" and p["type"] != "ints"]
        try:
            if function["shape"] == "value" and len(values) == len(params):
                return self._run_for_each_cell(function, values, args)
            return self._run_with_sets(function, args)
        except Exception as error:
            raise H3FunctionError(
                "%s%s: %s" % (PREFIX, name, _message(error))
            ) from error

    def _prepare(self, param: ValueParam, value: CellValue) -> _Prepared:
        """Prepares the argument of a parameter that takes one value."""
        given = _not_blank(value, param["type"])
        if given is None:
            if param["optional"]:
                return lambda: None
            if value is None:
                raise H3FunctionError("%s is required" % param["name"])
            return None
        return partial(self._converters[param["type"]], param["name"], given)

    def _prepare_set(self, param: SetParam, args: Sequence[Argument]) -> _Prepared:
        """Collects the arguments of a set parameter."""
        value_type = SET_TYPES[param["type"]]
        convert = self._converters[value_type]
        values = [
            given
            for arg in args
            for row in (arg if isinstance(arg, tuple) else ((arg,),))
            for value in row
            if (given := _not_blank(value, value_type)) is not None
        ]
        # A required set with nothing in it counts as blank.
        if not values and not param["optional"]:
            return None
        return lambda: [convert(param["name"], value) for value in values]

    def _run_once(self, function: Signature, prepared: Sequence[_Prepared]) -> Result:
        """Runs a function once. The result is blank if an argument is."""
        conversions = [arg for arg in prepared if arg is not None]
        if len(conversions) != len(prepared):
            return BLANK
        args = [convert() for convert in conversions]
        name = function["name"]
        if name in self._sizes:
            _check_rows(self._sizes[name](*args))
        if name in self._estimates:
            estimate = self._estimates[name](*args)
            if estimate > MAX_ROWS * ESTIMATE_MARGIN:
                raise H3FunctionError(
                    "the result has about %d rows, more than the limit of %d"
                    % (float("%.2g" % estimate), MAX_ROWS)
                )
        return self._implementations[name](*args)

    def _run_for_each_cell(
        self,
        function: Signature,
        params: Sequence[ValueParam],
        args: Sequence[Argument],
    ) -> Rows:
        """Runs a function that returns one value.

        Given ranges, it returns a range of the same size with one result for
        each cell.
        """
        values = [_unwrap(arg) for arg in args]
        ranges = [value for value in values if isinstance(value, tuple)]
        rows = len(ranges[0]) if ranges else 1
        columns = len(ranges[0][0]) if ranges else 1
        _check_rows(rows)
        # Calc's ranges are always rectangles.
        if any(len(each) != rows or len(each[0]) != columns for each in ranges):
            raise H3FunctionError("ranges must be the same size")

        def result(r: int, c: int) -> Value:
            try:
                cells = [
                    self._prepare(
                        param, value[r][c] if isinstance(value, tuple) else value
                    )
                    for param, value in zip(params, values, strict=True)
                ]
                return _check_value(self._run_once(function, cells))
            except Exception as error:
                if not ranges:
                    raise
                where = "row %d" % (r + 1)
                if columns > 1:
                    where += ", column %d" % (c + 1)
                raise H3FunctionError("%s: %s" % (where, _message(error))) from error

        return tuple(tuple(result(r, c) for c in range(columns)) for r in range(rows))

    def _run_with_sets(self, function: Signature, args: Sequence[Argument]) -> Rows:
        """Runs a function that returns several rows, or that takes a set.

        Its other arguments must each be a single value.
        """
        prepared: list[_Prepared] = []
        for i, param in enumerate(function["params"]):
            if param["type"] == "cells" or param["type"] == "ints":
                # A repeating parameter takes all the remaining arguments.
                given = args[i:] if param["repeating"] else args[i : i + 1]
                if not param["optional"] and given[0] is None:
                    raise H3FunctionError("%s is required" % param["name"])
                prepared.append(self._prepare_set(param, given))
            else:
                value = _unwrap(args[i])
                if isinstance(value, tuple):
                    raise H3FunctionError(
                        "%s must be a single value, not a range" % param["name"]
                    )
                prepared.append(self._prepare(param, value))
        result = self._run_once(function, prepared)
        if isinstance(result, (str, int, float)):
            return ((_check_value(result),),)
        _check_rows(len(result))
        # A column is a list of values, and a table is a list of rows.
        rows = tuple(
            tuple(
                _check_value(value)
                for value in ((row,) if isinstance(row, (str, int, float)) else row)
            )
            for row in result
        )
        return rows or ((BLANK,),)
