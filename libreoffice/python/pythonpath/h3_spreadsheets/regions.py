# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Converts between polygons and cells. The Python version of functions/regions.ts."""

import math
from collections.abc import Sequence
from typing import Literal, TypeAlias

import h3

from .definition import Point, Polygon, Ring
from .split import bounds_of, split

_Containment: TypeAlias = Literal["center", "full", "overlap", "bbox_overlap"]

# Maps the names of each containment mode in H3 bindings to its name in h3-py.
_CONTAINMENT: dict[str, _Containment] = {
    "center": "center",
    "containment_center": "center",
    "containmentcenter": "center",
    "full": "full",
    "containment_full": "full",
    "containmentfull": "full",
    "overlapping": "overlap",
    "overlap": "overlap",
    "containment_overlapping": "overlap",
    "containmentoverlapping": "overlap",
    "overlapping_bbox": "bbox_overlap",
    "overlap_bbox": "bbox_overlap",
    "bbox_overlap": "bbox_overlap",
    "containment_overlapping_bbox": "bbox_overlap",
    "containmentoverlappingbbox": "bbox_overlap",
}

# H3 allocates memory for every cell of the bounding box of a polygon. A
# polygon whose bounding box holds more cells than this is given to H3 in
# parts, one for each square of a grid.
_MAX_CELLS_IN_BOUNDS = 1000000
# The approximate number of cells in the bounding box of a part.
_CELLS_IN_PART = 250000
# The maximum number of squares on a side of the grid.
_MAX_SPLIT = 64

_EARTH_RADIUS_KM = 6371.007180918475


def _cells_in_area(area: float, res: int) -> float:
    """Estimates the cells at a resolution in an area on the unit sphere."""
    return area * _EARTH_RADIUS_KM**2 / h3.average_hexagon_area(res, "km^2")


def _cells_in_bounds(rings: Polygon, res: int) -> float:
    """Estimates the cells at a resolution in the bounding box of a polygon."""
    south, west, north, east = bounds_of(rings[0])
    # Like H3, treat a polygon wider than 180 degrees as crossing the
    # antimeridian, so its width is the narrower way around.
    width = 360 - (east - west) if east - west > 180 else east - west
    height = math.sin(math.radians(min(north, 90))) - math.sin(
        math.radians(max(south, -90))
    )
    return _cells_in_area(math.radians(width) * height, res)


def _ring_area(ring: Ring) -> float:
    """Computes the area of a ring on the unit sphere.

    Each edge goes the shorter way around.
    """
    total = 0.0
    # Each edge, starting with the one from the last point to the first.
    for (lat, lng), (next_lat, next_lng) in zip(
        ring[-1:] + ring[:-1], ring, strict=True
    ):
        across = math.radians(next_lng - lng)
        if across > math.pi:
            across -= 2 * math.pi
        elif across < -math.pi:
            across += 2 * math.pi
        total += across * (
            2 + math.sin(math.radians(lat)) + math.sin(math.radians(next_lat))
        )
    # A ring winding around the north pole measures the complementary area.
    area = abs(total) / 2
    return min(area, abs(4 * math.pi - area))


def estimate_cells(polygons: list[Polygon], res: int) -> float:
    """Estimates the cells at a resolution in several polygons."""
    total = 0.0
    for outline, *holes in polygons:
        area = _ring_area(outline)
        for hole in holes:
            area = max(area - _ring_area(hole), 0)
        total += _cells_in_area(area, res)
    return total


def _parts_of(rings: Polygon, res: int, whole: bool) -> list[Polygon]:
    """Splits a polygon into parts that are small enough for H3.

    If `whole` is true, a polygon that needs splitting is refused: use it for a
    containment mode that needs the whole cell in the polygon, which a cell
    across two parts would fail.
    """
    estimate = _cells_in_bounds(rings, res)
    if estimate <= _MAX_CELLS_IN_BOUNDS:
        return [rings]
    count = math.ceil(math.sqrt(estimate / _CELLS_IN_PART))
    _, west, _, east = bounds_of(rings[0])
    if whole or count > _MAX_SPLIT or east - west > 180:
        raise ValueError(
            "the polygon is too large for resolution %d: its bounding box holds "
            "about %d cells" % (res, float("%.2g" % estimate))
        )
    return split(rings, count)


def polygons_to_cells(
    polygons: list[Polygon], res: int, containment: str | None = None
) -> list[str]:
    """Finds the cells of several polygons, without duplicates."""
    name = "center" if containment is None else containment.strip().lower()
    mode = _CONTAINMENT.get(name)
    if mode is None:
        raise ValueError(
            'containment must be "center", "full", "overlapping" or "overlapping_bbox"'
        )
    # A dict keeps the order and removes duplicates.
    cells: dict[str, None] = {}
    for rings in polygons:
        for part in _parts_of(rings, res, mode == "full"):
            shape = h3.LatLngPoly(*part)
            cells.update(
                dict.fromkeys(
                    h3.polygon_to_cells(shape, res)
                    if containment is None
                    else h3.polygon_to_cells_experimental(shape, res, mode)
                )
            )
    return list(cells)


def cells_to_polygons(cells: list[str]) -> list[list[Sequence[Point]]]:
    """Outlines a set of cells as polygons."""
    # H3 can hang if a cell is repeated.
    seen: set[str] = set()
    for cell in cells:
        if cell in seen:
            raise ValueError('cells contains "%s" more than once' % cell)
        seen.add(cell)
    shape = h3.cells_to_h3shape(cells, tight=False)
    return [[polygon.outer, *polygon.holes] for polygon in shape]
