# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The implementations of the functions, with h3-py.

Each has the arguments and result of the function with the same name in the
function table, in functions/*.ts.
"""

import math

import h3

from . import geometry
from .polygon import polygons_from_geojson, polygons_from_wkt
from .regions import cells_to_polygons, estimate_cells, polygons_to_cells
from .runtime import Runtime, canonical

_LENGTH = ("km", "m", "rads")
_AREA = ("km^2", "m^2", "rads^2")


def _unit(unit, allowed):
    """Checks a unit, which can be written without its ^, as in h3-js."""
    if unit is None:
        return allowed[0]
    name = unit.strip().lower()
    for each in allowed:
        if name in (each, each.replace("^", "")):
            return each
    raise ValueError("unit must be one of %s" % ", ".join(allowed))


def _is_valid(check):
    return lambda value: isinstance(value, str) and check(canonical(value))


def _are_neighbor_cells(origin, destination):
    # h3-py returns False for this, where H3 reports an error.
    if h3.get_resolution(origin) != h3.get_resolution(destination):
        raise ValueError("Cell arguments had incompatible resolutions")
    return h3.are_neighbor_cells(origin, destination)


def _reverse_directed_edge(edge):
    origin, destination = h3.directed_edge_to_cells(edge)
    return h3.cells_to_directed_edge(destination, origin)


def _grid_disk_distances(origin, k):
    # h3-py has no function for this.
    cells = h3.grid_disk(origin, k)
    distances = {
        cell: distance
        for distance in range(k + 1)
        for cell in h3.grid_ring(origin, distance)
    }
    return [(cell, distances[cell]) for cell in sorted(cells, key=distances.get)]


IMPLEMENTATIONS = {
    # Indexing
    "LATLNG_TO_CELL": h3.latlng_to_cell,
    "CELL_TO_LAT": lambda cell: h3.cell_to_latlng(cell)[0],
    "CELL_TO_LNG": lambda cell: h3.cell_to_latlng(cell)[1],
    "CELL_TO_LATLNG": lambda cell: [h3.cell_to_latlng(cell)],
    "CELL_TO_LATLNG_WKT": lambda cell: geometry.point_wkt(h3.cell_to_latlng(cell)),
    "CELL_TO_LATLNG_GEOJSON": lambda cell: geometry.point_geojson(
        h3.cell_to_latlng(cell)
    ),
    "CELL_TO_BOUNDARY": h3.cell_to_boundary,
    "CELL_TO_BOUNDARY_WKT": lambda cell: geometry.polygon_wkt(
        [h3.cell_to_boundary(cell)]
    ),
    "CELL_TO_BOUNDARY_GEOJSON": lambda cell: geometry.polygon_geojson(
        [h3.cell_to_boundary(cell)]
    ),
    # Inspection
    "GET_RESOLUTION": h3.get_resolution,
    "GET_BASE_CELL_NUMBER": h3.get_base_cell_number,
    "GET_INDEX_DIGIT": h3.get_index_digit,
    "CONSTRUCT_CELL": lambda base_cell, digits: h3.construct_cell(base_cell, *digits),
    "IS_VALID_CELL": _is_valid(h3.is_valid_cell),
    "IS_VALID_INDEX": _is_valid(h3.is_valid_index),
    "IS_RES_CLASS_III": h3.is_res_class_III,
    "IS_PENTAGON": h3.is_pentagon,
    "GET_ICOSAHEDRON_FACES": h3.get_icosahedron_faces,
    # Hierarchy. Without a resolution, h3-py uses the next one.
    "CELL_TO_PARENT": h3.cell_to_parent,
    "CELL_TO_CENTER_CHILD": h3.cell_to_center_child,
    "CELL_TO_CHILDREN_SIZE": h3.cell_to_children_size,
    "CELL_TO_CHILD_POS": h3.cell_to_child_pos,
    "CHILD_POS_TO_CELL": lambda pos, parent, res: h3.child_pos_to_cell(
        parent, res, pos
    ),
    "CELL_TO_CHILDREN": h3.cell_to_children,
    "COMPACT_CELLS": h3.compact_cells,
    "UNCOMPACT_CELLS": h3.uncompact_cells,
    # Traversal
    "GRID_DISTANCE": h3.grid_distance,
    "ARE_NEIGHBOR_CELLS": _are_neighbor_cells,
    "GRID_DISK": h3.grid_disk,
    "GRID_DISK_DISTANCES": _grid_disk_distances,
    "GRID_RING": h3.grid_ring,
    "GRID_PATH_CELLS": h3.grid_path_cells,
    "CELL_TO_LOCAL_I": lambda origin, cell: h3.cell_to_local_ij(origin, cell)[0],
    "CELL_TO_LOCAL_J": lambda origin, cell: h3.cell_to_local_ij(origin, cell)[1],
    "CELL_TO_LOCAL_IJ": lambda origin, cell: [h3.cell_to_local_ij(origin, cell)],
    "LOCAL_IJ_TO_CELL": h3.local_ij_to_cell,
    # Directed edges
    "CELLS_TO_DIRECTED_EDGE": h3.cells_to_directed_edge,
    "IS_VALID_DIRECTED_EDGE": _is_valid(h3.is_valid_directed_edge),
    "GET_DIRECTED_EDGE_ORIGIN": h3.get_directed_edge_origin,
    "GET_DIRECTED_EDGE_DESTINATION": h3.get_directed_edge_destination,
    "REVERSE_DIRECTED_EDGE": _reverse_directed_edge,
    "DIRECTED_EDGE_TO_CELLS": lambda edge: [h3.directed_edge_to_cells(edge)],
    "ORIGIN_TO_DIRECTED_EDGES": h3.origin_to_directed_edges,
    "DIRECTED_EDGE_TO_BOUNDARY": h3.directed_edge_to_boundary,
    "DIRECTED_EDGE_TO_BOUNDARY_WKT": lambda edge: geometry.line_wkt(
        h3.directed_edge_to_boundary(edge)
    ),
    "DIRECTED_EDGE_TO_BOUNDARY_GEOJSON": lambda edge: geometry.line_geojson(
        h3.directed_edge_to_boundary(edge)
    ),
    # Vertexes
    "CELL_TO_VERTEX": h3.cell_to_vertex,
    "CELL_TO_VERTEXES": h3.cell_to_vertexes,
    "VERTEX_TO_LAT": lambda vertex: h3.vertex_to_latlng(vertex)[0],
    "VERTEX_TO_LNG": lambda vertex: h3.vertex_to_latlng(vertex)[1],
    "VERTEX_TO_LATLNG": lambda vertex: [h3.vertex_to_latlng(vertex)],
    "VERTEX_TO_LATLNG_WKT": lambda vertex: geometry.point_wkt(
        h3.vertex_to_latlng(vertex)
    ),
    "VERTEX_TO_LATLNG_GEOJSON": lambda vertex: geometry.point_geojson(
        h3.vertex_to_latlng(vertex)
    ),
    "IS_VALID_VERTEX": _is_valid(h3.is_valid_vertex),
    # Measurement. The averages do not take radians.
    "CELL_AREA": lambda cell, unit: h3.cell_area(cell, _unit(unit, _AREA)),
    "EDGE_LENGTH": lambda edge, unit: h3.edge_length(edge, _unit(unit, _LENGTH)),
    "GREAT_CIRCLE_DISTANCE": lambda lat1, lng1, lat2, lng2, unit: (
        h3.great_circle_distance((lat1, lng1), (lat2, lng2), _unit(unit, _LENGTH))
    ),
    "GET_HEXAGON_AREA_AVG": lambda res, unit: h3.average_hexagon_area(
        res, _unit(unit, _AREA[:2])
    ),
    "GET_HEXAGON_EDGE_LENGTH_AVG": lambda res, unit: h3.average_hexagon_edge_length(
        res, _unit(unit, _LENGTH[:2])
    ),
    # Regions
    "POLYGON_WKT_TO_CELLS": lambda wkt, res: polygons_to_cells(
        polygons_from_wkt(wkt), res
    ),
    "POLYGON_GEOJSON_TO_CELLS": lambda geojson, res: polygons_to_cells(
        polygons_from_geojson(geojson), res
    ),
    "POLYGON_WKT_TO_CELLS_EXPERIMENTAL": lambda wkt, res, containment: (
        polygons_to_cells(polygons_from_wkt(wkt), res, containment or "center")
    ),
    "POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL": lambda geojson, res, containment: (
        polygons_to_cells(polygons_from_geojson(geojson), res, containment or "center")
    ),
    "CELLS_TO_MULTI_POLYGON_WKT": lambda cells: geometry.multi_polygon_wkt(
        cells_to_polygons(cells)
    ),
    "CELLS_TO_MULTI_POLYGON_GEOJSON": lambda cells: geometry.multi_polygon_geojson(
        cells_to_polygons(cells)
    ),
    # Miscellaneous
    "GET_NUM_CELLS": h3.get_num_cells,
    "GET_RES0_CELLS": h3.get_res0_cells,
    "GET_PENTAGONS": h3.get_pentagons,
    "DEGS_TO_RADS": math.radians,
    "RADS_TO_DEGS": math.degrees,
    "VERSION": lambda: h3.versions()["c"],
}


def _disk_size(origin, k):
    return 3 * k * (k + 1) + 1 if k >= 0 else 0


# The number of rows a result will have, so that one that is too large is
# refused before it is computed.
SIZES = {
    "CELL_TO_CHILDREN": h3.cell_to_children_size,
    # A cell finer than the resolution is not counted. H3 reports it.
    "UNCOMPACT_CELLS": lambda cells, res: sum(
        h3.cell_to_children_size(cell, res)
        for cell in cells
        if h3.get_resolution(cell) <= res
    ),
    "GRID_DISK": _disk_size,
    "GRID_DISK_DISTANCES": _disk_size,
    # A ring has 6k cells, or the origin alone when k is 0.
    "GRID_RING": lambda origin, k: max(6 * k, 1),
    "GRID_PATH_CELLS": lambda origin, destination: (
        h3.grid_distance(origin, destination) + 1
    ),
}

# An estimate of the rows, where the number cannot be known.
ESTIMATES = {
    "POLYGON_WKT_TO_CELLS": lambda wkt, res: estimate_cells(
        polygons_from_wkt(wkt), res
    ),
    "POLYGON_GEOJSON_TO_CELLS": lambda geojson, res: estimate_cells(
        polygons_from_geojson(geojson), res
    ),
    "POLYGON_WKT_TO_CELLS_EXPERIMENTAL": lambda wkt, res, containment: estimate_cells(
        polygons_from_wkt(wkt), res
    ),
    "POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL": lambda geojson, res, containment: (
        estimate_cells(polygons_from_geojson(geojson), res)
    ),
}


def create_runtime(signatures):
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
