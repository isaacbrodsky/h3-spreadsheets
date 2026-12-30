# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Writes geometry as WKT and GeoJSON text. The Python version of functions/geometry.ts.

Both put the longitude first, and H3 points are (latitude, longitude). A
polygon is a list of rings: the outline, then any holes.
"""

from collections.abc import Iterable, Sequence
from decimal import Decimal

from .definition import Point


def _coordinate(value: float) -> str:
    """Formats a coordinate to 15 significant digits, without an exponent."""
    # Adding 0 turns -0 into 0.
    return format(Decimal("%.15g" % (value + 0.0)), "f")


def _wkt(points: Iterable[Point]) -> str:
    return ",".join(_coordinate(lng) + " " + _coordinate(lat) for lat, lng in points)


def _geojson(points: Iterable[Point]) -> str:
    return ",".join(
        "[%s,%s]" % (_coordinate(lng), _coordinate(lat)) for lat, lng in points
    )


def _closed(ring: Sequence[Point]) -> list[Point]:
    """Closes a ring by repeating its first point at the end."""
    return [*ring, *ring[:1]]


def _rings_wkt(rings: Iterable[Sequence[Point]]) -> str:
    return "(%s)" % ",".join("(%s)" % _wkt(_closed(ring)) for ring in rings)


def _rings_geojson(rings: Iterable[Sequence[Point]]) -> str:
    return "[%s]" % ",".join("[%s]" % _geojson(_closed(ring)) for ring in rings)


def point_wkt(point: Point) -> str:
    return "POINT(%s)" % _wkt([point])


def point_geojson(point: Point) -> str:
    return '{"type":"Point","coordinates":%s}' % _geojson([point])


def line_wkt(points: Iterable[Point]) -> str:
    return "LINESTRING(%s)" % _wkt(points)


def line_geojson(points: Iterable[Point]) -> str:
    return '{"type":"LineString","coordinates":[%s]}' % _geojson(points)


def polygon_wkt(rings: Iterable[Sequence[Point]]) -> str:
    return "POLYGON" + _rings_wkt(rings)


def polygon_geojson(rings: Iterable[Sequence[Point]]) -> str:
    return '{"type":"Polygon","coordinates":%s}' % _rings_geojson(rings)


def multi_polygon_wkt(polygons: Iterable[Iterable[Sequence[Point]]]) -> str:
    return "MULTIPOLYGON(%s)" % ",".join(map(_rings_wkt, polygons))


def multi_polygon_geojson(polygons: Iterable[Iterable[Sequence[Point]]]) -> str:
    return '{"type":"MultiPolygon","coordinates":[%s]}' % ",".join(
        map(_rings_geojson, polygons)
    )
