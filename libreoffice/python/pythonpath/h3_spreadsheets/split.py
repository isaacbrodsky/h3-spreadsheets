# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Splits a polygon along a grid over its bounding box.

The Python version of functions/split.ts. H3 allocates memory for every cell of the
bounding box of a polygon, so a long thin polygon is given to it a part at a
time.
"""

from typing import Literal, TypeAlias

from .definition import Point, Polygon, Ring

# South, west, north, east.
Bounds: TypeAlias = tuple[float, float, float, float]


def bounds_of(ring: Ring) -> Bounds:
    """Returns the bounding box of a ring: south, west, north, east."""
    lats = [lat for lat, _ in ring]
    lngs = [lng for _, lng in ring]
    return min(lats), min(lngs), max(lats), max(lngs)


def _clip(ring: Ring, axis: Literal[0, 1], bound: float, sign: Literal[1, -1]) -> Ring:
    """Clips a ring to one side of a line of latitude or longitude.

    `axis` is 0 for latitude and 1 for longitude, and `sign` is 1 to keep what
    is above `bound` and -1 to keep what is below.
    """

    def inside(point: Point) -> bool:
        return sign * (point[axis] - bound) >= 0

    def crossing(start: Point, end: Point) -> Point:
        """Finds the point where the line between two points crosses the bound."""
        part = (bound - start[axis]) / (end[axis] - start[axis])
        other = 1 - axis
        value = start[other] + part * (end[other] - start[other])
        return (bound, value) if axis == 0 else (value, bound)

    kept: Ring = []
    # Each edge, starting with the one from the last point to the first.
    for start, end in zip(ring[-1:] + ring[:-1], ring, strict=True):
        if inside(end) != inside(start):
            kept.append(crossing(start, end))
        if inside(end):
            kept.append(end)
    return kept


def _clip_to_box(ring: Ring, box: Bounds) -> Ring:
    """Clips a ring to a box. The result can be empty."""
    south, west, north, east = box
    for axis, bound, sign in (
        (0, south, 1),
        (0, north, -1),
        (1, west, 1),
        (1, east, -1),
    ):
        ring = _clip(ring, axis, bound, sign)
    return ring


def split(rings: Polygon, count: int) -> list[Polygon]:
    """Splits a polygon along a grid of `count` by `count` squares.

    Returns one part for each square the polygon is in.
    """
    south, west, north, east = bounds_of(rings[0])
    height = (north - south) / count
    width = (east - west) / count
    parts: list[Polygon] = []
    for row in range(count):
        for column in range(count):
            box = (
                south + row * height,
                west + column * width,
                # The last row and column end where the bounding box does.
                north if row == count - 1 else south + (row + 1) * height,
                east if column == count - 1 else west + (column + 1) * width,
            )
            outline, *holes = (_clip_to_box(ring, box) for ring in rings)
            if len(outline) >= 3:
                parts.append([outline, *(hole for hole in holes if len(hole) >= 3)])
    return parts
