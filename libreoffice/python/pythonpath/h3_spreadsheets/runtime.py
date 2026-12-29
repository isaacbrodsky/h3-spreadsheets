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

PREFIX = "H3_"
MAX_ROWS = 100000
MAX_TEXT_LENGTH = 32767
MAX_INT = 2**31 - 1

# Estimates are inexact. A result is refused if its estimate is more than the
# limit times this.
ESTIMATE_MARGIN = 1.5

# Maps each set type to the type of its values.
SET_TYPES = {"cells": "cell", "ints": "int"}

# The types whose values are never numbers.
TEXT_TYPES = ("cell", "edge", "vertex", "text")

BLANK = ""

_KINDS = {"cell": "cell", "edge": "directed edge", "vertex": "vertex"}
_EXAMPLES = {
    "cell": "8928308280fffff",
    "edge": "115283473fffffff",
    "vertex": "22528340bfffffff",
}

# Marks a required argument that is blank. The result is then blank.
_MISSING = object()

_HEX = re.compile(r"[0-9a-f]{1,16}")


class H3FunctionError(Exception):
    """An error in how a function is used."""


def canonical(text):
    """Converts an index to the form H3 writes.

    That is lower case, without leading zeros. Text that is not hexadecimal
    becomes an empty string, which is not a valid index.
    """
    index = text.strip().lower().lstrip("0")
    return index if _HEX.fullmatch(index) else ""


def _is_range(arg):
    return isinstance(arg, (tuple, list))


def _is_blank(value, value_type):
    return value is None or value == "" or (value_type in TEXT_TYPES and value == 0)


def _unwrap(arg):
    """Returns the value of a range of one cell, or any other argument as it is."""
    if _is_range(arg) and len(arg) == 1 and len(arg[0]) == 1:
        return arg[0][0]
    return arg


def _number(name, value):
    if not isinstance(value, (int, float)) or not math.isfinite(value):
        raise H3FunctionError("%s must be a number" % name)
    return value


def _whole(name, value):
    if not isinstance(value, (int, float)) or not float(value).is_integer():
        raise H3FunctionError("%s must be a whole number" % name)
    return int(value)


def _res(name, value):
    res = _whole(name, value)
    if not 0 <= res <= 15:
        raise H3FunctionError("Resolution argument was outside of acceptable range")
    return res


def _int(name, value):
    number = _whole(name, value)
    if abs(number) > MAX_INT:
        raise H3FunctionError("%s is out of range: %d" % (name, number))
    return number


def _text(name, value):
    if not isinstance(value, str):
        raise H3FunctionError("%s must be text" % name)
    return value


def _index(kind, is_valid):
    """Makes a converter for one kind of H3 index."""

    def convert(name, value):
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


def _message(error):
    # Some h3-py errors have no message. The name of their class describes them.
    return str(error) or type(error).__name__


def _check_rows(count):
    if count > MAX_ROWS:
        raise H3FunctionError(
            "the result has %d rows, more than the limit of %d" % (count, MAX_ROWS)
        )


def _check_value(value):
    if isinstance(value, str):
        # This is Excel's limit. Calc's is higher.
        if len(value) > MAX_TEXT_LENGTH:
            raise H3FunctionError(
                "the result has %d characters, more than the limit of %d"
                % (len(value), MAX_TEXT_LENGTH)
            )
        return value
    if not math.isfinite(value):
        raise H3FunctionError("the result is not a number")
    # Calc's numbers are double-precision, and TRUE is 1.
    return float(value)


class Runtime:
    """Runs functions.

    `signatures` are those in functions.json. `is_valid` has a check for each
    kind of H3 index.
    """

    def __init__(self, signatures, implementations, sizes, estimates, is_valid):
        self._functions = {function["name"]: function for function in signatures}
        self._implementations = implementations
        self._sizes = sizes
        self._estimates = estimates
        self._converters = {
            **{kind: _index(kind, check) for kind, check in is_valid.items()},
            "number": _number,
            "res": _res,
            "int": _int,
            "whole": _whole,
            "text": _text,
            "any": lambda name, value: value,
        }

    def call(self, name, args):
        """Runs a function and returns a tuple of rows."""
        function = self._functions[name]
        single = function["shape"] == "value" and not any(
            param["type"] in SET_TYPES for param in function["params"]
        )
        try:
            if single:
                return self._run_for_each_cell(function, args)
            return self._run_with_sets(function, args)
        except Exception as error:
            raise H3FunctionError(
                "%s%s: %s" % (PREFIX, name, _message(error))
            ) from error

    def _convert(self, param, value):
        """Converts the argument of a parameter that takes one value."""
        if _is_blank(value, param["type"]):
            if param["optional"]:
                return None
            if value is None:
                raise H3FunctionError("%s is required" % param["name"])
            return _MISSING
        return self._converters[param["type"]](param["name"], value)

    def _convert_set(self, param, given):
        """Collects and converts the arguments of a set parameter."""
        value_type = SET_TYPES[param["type"]]
        convert = self._converters[value_type]
        values = [
            convert(param["name"], value)
            for arg in given
            for row in (arg if _is_range(arg) else ((arg,),))
            for value in row
            if not _is_blank(value, value_type)
        ]
        # A required set with nothing in it counts as blank.
        return values if values or param["optional"] else _MISSING

    def _run_once(self, function, args):
        """Runs a function once. The result is blank if an argument is."""
        if any(arg is _MISSING for arg in args):
            return BLANK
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

    def _run_for_each_cell(self, function, args):
        """Runs a function that returns one value.

        Given ranges, it returns a range of the same size with one result for
        each cell.
        """
        params = function["params"]
        values = [_unwrap(arg) for arg in args]
        ranges = [value for value in values if _is_range(value)]
        rows = len(ranges[0]) if ranges else 1
        columns = len(ranges[0][0]) if ranges else 1
        _check_rows(rows)
        # Calc's ranges are always rectangles.
        if any(len(each) != rows or len(each[0]) != columns for each in ranges):
            raise H3FunctionError("ranges must be the same size")

        def result(r, c):
            try:
                cells = [
                    self._convert(param, value[r][c] if _is_range(value) else value)
                    for param, value in zip(params, values)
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

    def _run_with_sets(self, function, args):
        """Runs a function that returns several rows, or that takes a set.

        Its other arguments must each be a single value.
        """
        converted = []
        for i, param in enumerate(function["params"]):
            if param["type"] in SET_TYPES:
                # A repeating parameter takes all the remaining arguments.
                given = args[i:] if param["repeating"] else args[i : i + 1]
                if not param["optional"] and given[0] is None:
                    raise H3FunctionError("%s is required" % param["name"])
                converted.append(self._convert_set(param, given))
            else:
                value = _unwrap(args[i])
                if _is_range(value):
                    raise H3FunctionError(
                        "%s must be a single value, not a range" % param["name"]
                    )
                converted.append(self._convert(param, value))
        result = self._run_once(function, converted)
        if not isinstance(result, (list, tuple)):
            return ((_check_value(result),),)
        _check_rows(len(result))
        # A column is a list of values, and a table is a list of rows.
        rows = tuple(
            tuple(_check_value(value) for value in (row if _is_range(row) else (row,)))
            for row in result
        )
        return rows or ((BLANK,),)
