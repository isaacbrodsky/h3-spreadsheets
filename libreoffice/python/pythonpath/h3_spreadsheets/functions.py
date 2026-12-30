# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Implements the functions with h3-py.

Each takes the arguments and returns the result of the function with the same
name in functions/*.ts.
"""

import math
from collections.abc import Callable, Sequence
from operator import itemgetter
from typing import Literal, TypeAlias, TypeVar

import h3

from . import geometry
from .definition import Implementation, Point, RowCount, Signature, Value
from .polygon import polygons_from_geojson, polygons_from_wkt
from .regions import cells_to_polygons, estimate_cells, polygons_to_cells
from .runtime import Runtime, canonical

LengthUnit: TypeAlias = Literal["km", "m", "rads"]
AreaUnit: TypeAlias = Literal["km^2", "m^2", "rads^2"]
_Unit = TypeVar("_Unit", bound=str)

_LENGTH: tuple[LengthUnit, ...] = ("km", "m", "rads")
_AREA: tuple[AreaUnit, ...] = ("km^2", "m^2", "rads^2")
# The averages do not take radians.
_AVERAGE_LENGTH: tuple[Literal["km", "m"], ...] = ("km", "m")
_AVERAGE_AREA: tuple[Literal["km^2", "m^2"], ...] = ("km^2", "m^2")


def _unit(unit: str | None, allowed: tuple[_Unit, ...]) -> _Unit:
    """Checks a unit, which can be written without its ^, as in h3-js."""
    if unit is None:
        return allowed[0]
    name = unit.strip().lower()
    for each in allowed:
        if name in (each, each.replace("^", "")):
            return each
    raise ValueError("unit must be one of %s" % ", ".join(allowed))


def _is_valid(value: Value, check: Callable[[str], bool]) -> bool:
    return isinstance(value, str) and check(canonical(value))


# Indexing


def _cell_to_lat(cell: str) -> float:
    return h3.cell_to_latlng(cell)[0]


def _cell_to_lng(cell: str) -> float:
    return h3.cell_to_latlng(cell)[1]


def _cell_to_latlng(cell: str) -> list[Point]:
    return [h3.cell_to_latlng(cell)]


def _cell_to_latlng_wkt(cell: str) -> str:
    return geometry.point_wkt(h3.cell_to_latlng(cell))


def _cell_to_latlng_geojson(cell: str) -> str:
    return geometry.point_geojson(h3.cell_to_latlng(cell))


def _cell_to_boundary_wkt(cell: str) -> str:
    return geometry.polygon_wkt([h3.cell_to_boundary(cell)])


def _cell_to_boundary_geojson(cell: str) -> str:
    return geometry.polygon_geojson([h3.cell_to_boundary(cell)])


# Inspection


def _construct_cell(base_cell: int, digits: list[int]) -> str:
    return h3.construct_cell(base_cell, *digits)


def _is_valid_cell(value: Value) -> bool:
    return _is_valid(value, h3.is_valid_cell)


def _is_valid_index(value: Value) -> bool:
    return _is_valid(value, h3.is_valid_index)


# Hierarchy


def _compact_cells(cells: list[str]) -> list[str]:
    return h3.compact_cells(dict.fromkeys(cells))


def _child_pos_to_cell(pos: int, parent: str, res: int) -> str:
    return h3.child_pos_to_cell(parent, res, pos)


# Traversal


def _are_neighbor_cells(origin: str, destination: str) -> bool:
    # h3-py returns False for this, where H3 reports an error.
    if h3.get_resolution(origin) != h3.get_resolution(destination):
        raise ValueError("Cell arguments had incompatible resolutions")
    return h3.are_neighbor_cells(origin, destination)


def _grid_disk_distances(origin: str, k: int) -> list[tuple[str, int]]:
    # h3-py has no function for this.
    cells = h3.grid_disk(origin, k)
    distances = {
        cell: distance
        for distance in range(k + 1)
        for cell in h3.grid_ring(origin, distance)
    }
    return sorted(((cell, distances[cell]) for cell in cells), key=itemgetter(1))


def _cell_to_local_i(origin: str, cell: str) -> int:
    return h3.cell_to_local_ij(origin, cell)[0]


def _cell_to_local_j(origin: str, cell: str) -> int:
    return h3.cell_to_local_ij(origin, cell)[1]


def _cell_to_local_ij(origin: str, cell: str) -> list[tuple[int, int]]:
    return [h3.cell_to_local_ij(origin, cell)]


# Directed edges


def _is_valid_directed_edge(value: Value) -> bool:
    return _is_valid(value, h3.is_valid_directed_edge)


def _reverse_directed_edge(edge: str) -> str:
    origin, destination = h3.directed_edge_to_cells(edge)
    return h3.cells_to_directed_edge(destination, origin)


def _directed_edge_to_cells(edge: str) -> list[tuple[str, str]]:
    return [h3.directed_edge_to_cells(edge)]


def _directed_edge_to_boundary_wkt(edge: str) -> str:
    return geometry.line_wkt(h3.directed_edge_to_boundary(edge))


def _directed_edge_to_boundary_geojson(edge: str) -> str:
    return geometry.line_geojson(h3.directed_edge_to_boundary(edge))


# Vertexes


def _vertex_to_lat(vertex: str) -> float:
    return h3.vertex_to_latlng(vertex)[0]


def _vertex_to_lng(vertex: str) -> float:
    return h3.vertex_to_latlng(vertex)[1]


def _vertex_to_latlng(vertex: str) -> list[Point]:
    return [h3.vertex_to_latlng(vertex)]


def _vertex_to_latlng_wkt(vertex: str) -> str:
    return geometry.point_wkt(h3.vertex_to_latlng(vertex))


def _vertex_to_latlng_geojson(vertex: str) -> str:
    return geometry.point_geojson(h3.vertex_to_latlng(vertex))


def _is_valid_vertex(value: Value) -> bool:
    return _is_valid(value, h3.is_valid_vertex)


# Measurement


def _cell_area(cell: str, unit: str | None) -> float:
    return h3.cell_area(cell, _unit(unit, _AREA))


def _edge_length(edge: str, unit: str | None) -> float:
    return h3.edge_length(edge, _unit(unit, _LENGTH))


def _great_circle_distance(
    lat1: float, lng1: float, lat2: float, lng2: float, unit: str | None
) -> float:
    return h3.great_circle_distance((lat1, lng1), (lat2, lng2), _unit(unit, _LENGTH))


def _get_hexagon_area_avg(res: int, unit: str | None) -> float:
    return h3.average_hexagon_area(res, _unit(unit, _AVERAGE_AREA))


def _get_hexagon_edge_length_avg(res: int, unit: str | None) -> float:
    return h3.average_hexagon_edge_length(res, _unit(unit, _AVERAGE_LENGTH))


# Regions


def _polygon_wkt_to_cells(wkt: str, res: int) -> list[str]:
    return polygons_to_cells(polygons_from_wkt(wkt), res)


def _polygon_geojson_to_cells(geojson: str, res: int) -> list[str]:
    return polygons_to_cells(polygons_from_geojson(geojson), res)


def _polygon_wkt_to_cells_experimental(
    wkt: str, res: int, containment: str | None
) -> list[str]:
    return polygons_to_cells(polygons_from_wkt(wkt), res, containment or "center")


def _polygon_geojson_to_cells_experimental(
    geojson: str, res: int, containment: str | None
) -> list[str]:
    return polygons_to_cells(
        polygons_from_geojson(geojson), res, containment or "center"
    )


def _cells_to_multi_polygon_wkt(cells: list[str]) -> str:
    return geometry.multi_polygon_wkt(cells_to_polygons(cells))


def _cells_to_multi_polygon_geojson(cells: list[str]) -> str:
    return geometry.multi_polygon_geojson(cells_to_polygons(cells))


# Miscellaneous


def _version() -> str:
    return h3.versions()["c"]


IMPLEMENTATIONS: dict[str, Implementation] = {
    # Indexing
    "LATLNG_TO_CELL": h3.latlng_to_cell,
    "CELL_TO_LAT": _cell_to_lat,
    "CELL_TO_LNG": _cell_to_lng,
    "CELL_TO_LATLNG": _cell_to_latlng,
    "CELL_TO_LATLNG_WKT": _cell_to_latlng_wkt,
    "CELL_TO_LATLNG_GEOJSON": _cell_to_latlng_geojson,
    "CELL_TO_BOUNDARY": h3.cell_to_boundary,
    "CELL_TO_BOUNDARY_WKT": _cell_to_boundary_wkt,
    "CELL_TO_BOUNDARY_GEOJSON": _cell_to_boundary_geojson,
    # Inspection
    "GET_RESOLUTION": h3.get_resolution,
    "GET_BASE_CELL_NUMBER": h3.get_base_cell_number,
    "GET_INDEX_DIGIT": h3.get_index_digit,
    "CONSTRUCT_CELL": _construct_cell,
    "IS_VALID_CELL": _is_valid_cell,
    "IS_VALID_INDEX": _is_valid_index,
    "IS_RES_CLASS_III": h3.is_res_class_III,
    "IS_PENTAGON": h3.is_pentagon,
    "GET_ICOSAHEDRON_FACES": h3.get_icosahedron_faces,
    # Hierarchy. Without a resolution, h3-py uses the next one.
    "CELL_TO_PARENT": h3.cell_to_parent,
    "CELL_TO_CENTER_CHILD": h3.cell_to_center_child,
    "CELL_TO_CHILDREN_SIZE": h3.cell_to_children_size,
    "CELL_TO_CHILD_POS": h3.cell_to_child_pos,
    "CHILD_POS_TO_CELL": _child_pos_to_cell,
    "CELL_TO_CHILDREN": h3.cell_to_children,
    "COMPACT_CELLS": _compact_cells,
    "UNCOMPACT_CELLS": h3.uncompact_cells,
    # Traversal
    "GRID_DISTANCE": h3.grid_distance,
    "ARE_NEIGHBOR_CELLS": _are_neighbor_cells,
    "GRID_DISK": h3.grid_disk,
    "GRID_DISK_DISTANCES": _grid_disk_distances,
    "GRID_RING": h3.grid_ring,
    "GRID_PATH_CELLS": h3.grid_path_cells,
    "CELL_TO_LOCAL_I": _cell_to_local_i,
    "CELL_TO_LOCAL_J": _cell_to_local_j,
    "CELL_TO_LOCAL_IJ": _cell_to_local_ij,
    "LOCAL_IJ_TO_CELL": h3.local_ij_to_cell,
    # Directed edges
    "CELLS_TO_DIRECTED_EDGE": h3.cells_to_directed_edge,
    "IS_VALID_DIRECTED_EDGE": _is_valid_directed_edge,
    "GET_DIRECTED_EDGE_ORIGIN": h3.get_directed_edge_origin,
    "GET_DIRECTED_EDGE_DESTINATION": h3.get_directed_edge_destination,
    "REVERSE_DIRECTED_EDGE": _reverse_directed_edge,
    "DIRECTED_EDGE_TO_CELLS": _directed_edge_to_cells,
    "ORIGIN_TO_DIRECTED_EDGES": h3.origin_to_directed_edges,
    "DIRECTED_EDGE_TO_BOUNDARY": h3.directed_edge_to_boundary,
    "DIRECTED_EDGE_TO_BOUNDARY_WKT": _directed_edge_to_boundary_wkt,
    "DIRECTED_EDGE_TO_BOUNDARY_GEOJSON": _directed_edge_to_boundary_geojson,
    # Vertexes
    "CELL_TO_VERTEX": h3.cell_to_vertex,
    "CELL_TO_VERTEXES": h3.cell_to_vertexes,
    "VERTEX_TO_LAT": _vertex_to_lat,
    "VERTEX_TO_LNG": _vertex_to_lng,
    "VERTEX_TO_LATLNG": _vertex_to_latlng,
    "VERTEX_TO_LATLNG_WKT": _vertex_to_latlng_wkt,
    "VERTEX_TO_LATLNG_GEOJSON": _vertex_to_latlng_geojson,
    "IS_VALID_VERTEX": _is_valid_vertex,
    # Measurement
    "CELL_AREA": _cell_area,
    "EDGE_LENGTH": _edge_length,
    "GREAT_CIRCLE_DISTANCE": _great_circle_distance,
    "GET_HEXAGON_AREA_AVG": _get_hexagon_area_avg,
    "GET_HEXAGON_EDGE_LENGTH_AVG": _get_hexagon_edge_length_avg,
    # Regions
    "POLYGON_WKT_TO_CELLS": _polygon_wkt_to_cells,
    "POLYGON_GEOJSON_TO_CELLS": _polygon_geojson_to_cells,
    "POLYGON_WKT_TO_CELLS_EXPERIMENTAL": _polygon_wkt_to_cells_experimental,
    "POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL": _polygon_geojson_to_cells_experimental,
    "CELLS_TO_MULTI_POLYGON_WKT": _cells_to_multi_polygon_wkt,
    "CELLS_TO_MULTI_POLYGON_GEOJSON": _cells_to_multi_polygon_geojson,
    # Miscellaneous
    "GET_NUM_CELLS": h3.get_num_cells,
    "GET_RES0_CELLS": h3.get_res0_cells,
    "GET_PENTAGONS": h3.get_pentagons,
    "DEGS_TO_RADS": math.radians,
    "RADS_TO_DEGS": math.degrees,
    "VERSION": _version,
}


def _disk_size(origin: str, k: int) -> int:
    return 3 * k * (k + 1) + 1 if k >= 0 else 0


def _ring_size(origin: str, k: int) -> int:
    # A ring has 6k cells, or the origin alone when k is 0.
    return max(6 * k, 1)


def _path_size(origin: str, destination: str) -> int:
    return h3.grid_distance(origin, destination) + 1


def _uncompact_size(cells: list[str], res: int) -> int:
    # A cell finer than the resolution is not counted. H3 reports it.
    return sum(
        h3.cell_to_children_size(cell, res)
        for cell in cells
        if h3.get_resolution(cell) <= res
    )


# Counts the rows of a result, to refuse a large one before computing it.
SIZES: dict[str, RowCount] = {
    "CELL_TO_CHILDREN": h3.cell_to_children_size,
    "UNCOMPACT_CELLS": _uncompact_size,
    "GRID_DISK": _disk_size,
    "GRID_DISK_DISTANCES": _disk_size,
    "GRID_RING": _ring_size,
    "GRID_PATH_CELLS": _path_size,
}


def _estimate_wkt(wkt: str, res: int, containment: str | None = None) -> float:
    return estimate_cells(polygons_from_wkt(wkt), res)


def _estimate_geojson(geojson: str, res: int, containment: str | None = None) -> float:
    return estimate_cells(polygons_from_geojson(geojson), res)


# Estimates the rows of a result that cannot be counted before computing it.
ESTIMATES: dict[str, RowCount] = {
    "POLYGON_WKT_TO_CELLS": _estimate_wkt,
    "POLYGON_GEOJSON_TO_CELLS": _estimate_geojson,
    "POLYGON_WKT_TO_CELLS_EXPERIMENTAL": _estimate_wkt,
    "POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL": _estimate_geojson,
}


def create_runtime(signatures: Sequence[Signature]) -> Runtime:
    return Runtime(
        signatures,
        IMPLEMENTATIONS,
        SIZES,
        ESTIMATES,
        {
            "cell": h3.is_valid_cell,
            "edge": h3.is_valid_directed_edge,
            "vertex": h3.is_valid_vertex,
        },
    )
