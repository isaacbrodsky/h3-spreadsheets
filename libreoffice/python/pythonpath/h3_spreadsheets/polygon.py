# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Reads polygons from WKT or GeoJSON text. The Python version of functions/polygon.ts.

The text has the longitude first. A polygon is a list of rings (the outline,
then any holes), each a list of points in the order H3 uses: (latitude,
longitude).
"""

import json
import math
import re
from collections.abc import Callable
from typing import TypeVar

from .definition import Point, Polygon, Ring

_T = TypeVar("_T")

_NUMBER = r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?"
_WKT = re.compile(r"\s*(MULTI)?POLYGON\s*(?:(EMPTY)|\((.*)\))\s*", re.I | re.S)
_WKT_POLYGON = re.compile(r"\s*\(((?:[^()]*\([^()]*\))*[^()]*)\)\s*(,|\Z)")
_WKT_RING = re.compile(r"\s*\(([^()]*)\)\s*(,|\Z)")
_WKT_POINT = re.compile(r"\s*(%s)\s+(%s)\s*" % (_NUMBER, _NUMBER))


class _Invalid(Exception):
    """The text is not a polygon."""


def _coordinate(value: object) -> float:
    # In Python, True is an int.
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise _Invalid
    if not math.isfinite(value):
        raise _Invalid
    return value


def _ring(points: list[Point]) -> Ring:
    """Checks a ring, and drops the last point when it repeats the first."""
    if len(points) > 1 and points[0] == points[-1]:
        points = points[:-1]
    if len(points) < 3:
        raise _Invalid
    return points


def _wkt_ring(text: str) -> Ring:
    points: list[Point] = []
    for part in text.split(","):
        match = _WKT_POINT.fullmatch(part)
        if not match:
            raise _Invalid
        points.append((_coordinate(float(match[2])), _coordinate(float(match[1]))))
    return _ring(points)


def _wkt_list(
    pattern: re.Pattern[str], read: Callable[[str], _T], body: str
) -> list[_T]:
    """Reads a list of items in parentheses, with commas between them."""
    items: list[_T] = []
    position = 0
    while True:
        match = pattern.match(body, position)
        if not match:
            raise _Invalid
        items.append(read(match[1]))
        if match[2] == "":
            return items
        position = match.end()


def _wkt_polygon(body: str) -> Polygon:
    return _wkt_list(_WKT_RING, _wkt_ring, body)


def polygons_from_wkt(text: str) -> list[Polygon]:
    """Reads the polygons of a WKT POLYGON or MULTIPOLYGON."""
    match = _WKT.fullmatch(text)
    try:
        if not match:
            raise _Invalid
        multi, empty, body = match.groups()
        if empty:
            return []
        if multi:
            return _wkt_list(_WKT_POLYGON, _wkt_polygon, body)
        return [_wkt_polygon(body)]
    except _Invalid:
        raise ValueError("wkt must be a WKT POLYGON or MULTIPOLYGON") from None


def _geojson_point(position: object) -> Point:
    if not isinstance(position, list) or len(position) < 2:
        raise _Invalid
    return (_coordinate(position[1]), _coordinate(position[0]))


def _geojson_ring(positions: object) -> Ring:
    if not isinstance(positions, list):
        raise _Invalid
    return _ring([_geojson_point(position) for position in positions])


def _geojson_polygon(coordinates: object) -> Polygon:
    if not isinstance(coordinates, list) or not coordinates:
        raise _Invalid
    return [_geojson_ring(positions) for positions in coordinates]


def _geojson_polygons(geometry: object) -> list[Polygon]:
    if not isinstance(geometry, dict):
        raise _Invalid
    coordinates = geometry.get("coordinates")
    if not isinstance(coordinates, list):
        raise _Invalid
    if geometry.get("type") == "Polygon":
        # A polygon without coordinates is empty.
        return [_geojson_polygon(coordinates)] if coordinates else []
    if geometry.get("type") == "MultiPolygon":
        return [_geojson_polygon(each) for each in coordinates]
    raise _Invalid


def polygons_from_geojson(text: str) -> list[Polygon]:
    """Reads the polygons of a GeoJSON Polygon or MultiPolygon.

    It can also be a Feature that has one.
    """
    try:
        value: object = json.loads(text)
        if isinstance(value, dict) and value.get("type") == "Feature":
            value = value.get("geometry")
        return _geojson_polygons(value)
    except (_Invalid, ValueError, RecursionError):
        raise ValueError("geojson must be a GeoJSON Polygon or MultiPolygon") from None
