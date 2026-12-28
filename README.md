# h3-spreadsheets

[![test](https://github.com/isaacbrodsky/h3-spreadsheets/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/isaacbrodsky/h3-spreadsheets/actions/workflows/test.yml)
[![codecov](https://codecov.io/gh/isaacbrodsky/h3-spreadsheets/branch/main/graph/badge.svg)](https://codecov.io/gh/isaacbrodsky/h3-spreadsheets)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![H3 Version](https://img.shields.io/badge/h3-v4.5.0-blue.svg)](https://github.com/uber/h3/releases/tag/v4.5.0)

[h3-spreadsheets](https://github.com/isaacbrodsky/h3-spreadsheets) provides the [H3](https://github.com/uber/h3) geospatial indexing functions as spreadsheet formulas, for Google Sheets and Excel. It is built on [h3-js](https://github.com/uber/h3-js).

```
=H3_LATLNG_TO_CELL(37.7759, -122.418, 9)
```

You should see `8928308280fffff` as the result.

# Google Sheets

1. Download `Code.js` from the [latest release](https://github.com/isaacbrodsky/h3-spreadsheets/releases), or build it as described in [DEVELOPMENT.md](DEVELOPMENT.md).
2. In your spreadsheet, open Extensions > Apps Script.
3. Paste the contents of `Code.js` into a script file, replacing what is there, and save.
4. Back in the spreadsheet, enter a formula such as the one above.

The functions are then available in that spreadsheet, and in copies made of it. To update, paste the new `Code.js` over the old one.

# Excel

The same functions are available as an add-in for Excel on the web and Excel for Microsoft 365. The only difference is the name: Excel uses `H3GEO.` where Google Sheets uses `H3_`, so `H3_LATLNG_TO_CELL` is `=H3GEO.LATLNG_TO_CELL(37.7759, -122.418, 9)` in Excel. The function reference covers both.

To try it, serve its files over HTTPS and sideload its manifest, as described in [DEVELOPMENT.md](DEVELOPMENT.md#excel-add-in).

# Functions

Names follow the [H3 API](https://h3geo.org/docs/api/indexing), in upper case with underscores and an `H3_` prefix. `cell` arguments are H3 cells.

## Indexing

Each function is described in the [indexing reference](docs/api/indexing.md), with examples.

| Function                                       | Returns                                                               |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| `H3_LATLNG_TO_CELL(lat, lng, res)`             | The cell containing a point                                           |
| `H3_CELL_TO_LAT(cell)`, `H3_CELL_TO_LNG(cell)` | The center of a cell                                                  |
| `H3_CELL_TO_LATLNG(cell)`                      | The center of a cell, as a latitude and a longitude in two cells      |
| `H3_CELL_TO_LATLNG_WKT(cell)`                  | The center of a cell as a WKT `POINT`                                 |
| `H3_CELL_TO_LATLNG_GEOJSON(cell)`              | The center of a cell as a GeoJSON `Point`                             |
| `H3_CELL_TO_BOUNDARY(cell)`                    | The corners of a cell, a row for each with its latitude and longitude |
| `H3_CELL_TO_BOUNDARY_WKT(cell)`                | The outline of a cell as a WKT `POLYGON`                              |
| `H3_CELL_TO_BOUNDARY_GEOJSON(cell)`            | The outline of a cell as a GeoJSON `Polygon`                          |

## Inspection

Each function is described in the [inspection reference](docs/api/inspection.md), with examples.

| Function                                     | Returns                                                                                 |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| `H3_GET_RESOLUTION(cell)`                    | The resolution of a cell, 0 to 15                                                       |
| `H3_GET_BASE_CELL_NUMBER(cell)`              | The base cell number of a cell, 0 to 121                                                |
| `H3_GET_INDEX_DIGIT(cell, res)`              | The digit of a cell at a resolution, 0 to 7                                             |
| `H3_CONSTRUCT_CELL(base_cell, [digit, ...])` | The cell with these components, given the digit for each resolution as values or ranges |
| `H3_IS_VALID_CELL(value)`                    | `TRUE` if the value is a valid cell                                                     |
| `H3_IS_VALID_INDEX(value)`                   | `TRUE` if the value is a valid cell, directed edge or vertex                            |
| `H3_IS_RES_CLASS_III(cell)`                  | `TRUE` if the cell's resolution has Class III orientation                               |
| `H3_IS_PENTAGON(cell)`                       | `TRUE` if the cell is a pentagon                                                        |
| `H3_GET_ICOSAHEDRON_FACES(cell)`             | Each icosahedron face the cell intersects, 0 to 19, in the cells below                  |

## Hierarchy

Each function is described in the [hierarchy reference](docs/api/hierarchy.md), with examples.

| Function                                       | Returns                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `H3_CELL_TO_PARENT(cell, [res])`               | The ancestor of a cell at a coarser resolution                                              |
| `H3_CELL_TO_CENTER_CHILD(cell, [res])`         | The center descendant of a cell at a finer resolution                                       |
| `H3_CELL_TO_CHILDREN_SIZE(cell, [res])`        | How many descendants a cell has at a finer resolution                                       |
| `H3_CELL_TO_CHILD_POS(child, parent_res)`      | The position of a cell among the descendants of its ancestor at `parent_res`                |
| `H3_CHILD_POS_TO_CELL(pos, parent, child_res)` | The descendant of `parent` at that position                                                 |
| `H3_CELL_TO_CHILDREN(cell, [res])`             | Each descendant of a cell at a finer resolution, in the cells below                         |
| `H3_COMPACT_CELLS(cells)`                      | The smallest set of cells that covers the same area as a range of cells, in the cells below |
| `H3_UNCOMPACT_CELLS(cells, res)`               | Each cell at a resolution that a range of cells covers, in the cells below                  |

## Traversal

Each function is described in the [traversal reference](docs/api/traversal.md), with examples.

| Function                                                               | Returns                                                                        |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `H3_GRID_DISTANCE(origin, destination)`                                | The distance between two cells, in cells                                       |
| `H3_ARE_NEIGHBOR_CELLS(origin, destination)`                           | `TRUE` if two cells share an edge                                              |
| `H3_GRID_DISK(origin, k)`                                              | Each cell within `k` cells of the origin, in the cells below                   |
| `H3_GRID_DISK_DISTANCES(origin, k)`                                    | Each cell within `k` cells of the origin, and its distance, in the cells below |
| `H3_GRID_RING(origin, k)`                                              | Each cell at exactly `k` cells from the origin, in the cells below             |
| `H3_GRID_PATH_CELLS(origin, destination)`                              | Each cell of a line from one cell to another, in the cells below               |
| `H3_CELL_TO_LOCAL_IJ(origin, cell)`                                    | The I and J coordinates of a cell relative to an origin, in two cells          |
| `H3_CELL_TO_LOCAL_I(origin, cell)`, `H3_CELL_TO_LOCAL_J(origin, cell)` | One coordinate of a cell relative to an origin                                 |
| `H3_LOCAL_IJ_TO_CELL(origin, i, j)`                                    | The cell at I and J coordinates relative to an origin                          |

## Directed edges

Each function is described in the [directed edge reference](docs/api/directed-edges.md), with examples.

| Function                                         | Returns                                                                                   |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `H3_CELLS_TO_DIRECTED_EDGE(origin, destination)` | The directed edge from a cell to a neighbor                                               |
| `H3_IS_VALID_DIRECTED_EDGE(value)`               | `TRUE` if the value is a valid directed edge                                              |
| `H3_GET_DIRECTED_EDGE_ORIGIN(edge)`              | The cell a directed edge is from                                                          |
| `H3_GET_DIRECTED_EDGE_DESTINATION(edge)`         | The cell a directed edge is to                                                            |
| `H3_REVERSE_DIRECTED_EDGE(edge)`                 | The directed edge between the same cells the other way                                    |
| `H3_DIRECTED_EDGE_TO_CELLS(edge)`                | The origin and the destination of a directed edge, in two cells                           |
| `H3_ORIGIN_TO_DIRECTED_EDGES(origin)`            | Each directed edge from a cell, in the cells below                                        |
| `H3_DIRECTED_EDGE_TO_BOUNDARY(edge)`             | The points of the line of a directed edge, a row for each with its latitude and longitude |
| `H3_DIRECTED_EDGE_TO_BOUNDARY_WKT(edge)`         | The line of a directed edge as a WKT `LINESTRING`                                         |
| `H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON(edge)`     | The line of a directed edge as a GeoJSON `LineString`                                     |

## Vertexes

Each function is described in the [vertex reference](docs/api/vertexes.md), with examples.

| Function                                               | Returns                                                              |
| ------------------------------------------------------ | -------------------------------------------------------------------- |
| `H3_CELL_TO_VERTEX(cell, vertex_num)`                  | One vertex of a cell                                                 |
| `H3_CELL_TO_VERTEXES(cell)`                            | Each vertex of a cell, in the cells below                            |
| `H3_VERTEX_TO_LAT(vertex)`, `H3_VERTEX_TO_LNG(vertex)` | The position of a vertex                                             |
| `H3_VERTEX_TO_LATLNG(vertex)`                          | The position of a vertex, as a latitude and a longitude in two cells |
| `H3_VERTEX_TO_LATLNG_WKT(vertex)`                      | The position of a vertex as a WKT `POINT`                            |
| `H3_VERTEX_TO_LATLNG_GEOJSON(vertex)`                  | The position of a vertex as a GeoJSON `Point`                        |
| `H3_IS_VALID_VERTEX(value)`                            | `TRUE` if the value is a valid vertex                                |

## Regions

Each function is described in the [region reference](docs/api/regions.md), with examples.

| Function                                                                | Returns                                                                           |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `H3_POLYGON_WKT_TO_CELLS(wkt, res)`                                     | Each cell whose center is in a WKT `POLYGON`, in the cells below                  |
| `H3_POLYGON_GEOJSON_TO_CELLS(geojson, res)`                             | Each cell whose center is in a GeoJSON `Polygon`, in the cells below              |
| `H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL(wkt, res, [containment])`         | Each cell in a WKT `POLYGON`, as `containment` defines it, in the cells below     |
| `H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL(geojson, res, [containment])` | Each cell in a GeoJSON `Polygon`, as `containment` defines it, in the cells below |
| `H3_CELLS_TO_MULTI_POLYGON_WKT(cells)`                                  | The outline of a range of cells as a WKT `MULTIPOLYGON`                           |
| `H3_CELLS_TO_MULTI_POLYGON_GEOJSON(cells)`                              | The outline of a range of cells as a GeoJSON `MultiPolygon`                       |

## Measurement

See the [measurement reference](docs/api/measurement.md) for details and examples. `unit` is `"km"`, `"m"` or `"rads"` for a length and `"km^2"`, `"m^2"` or `"rads^2"` for an area. The averages do not take radians. The default is kilometers, or square kilometers for an area.

| Function                                                   | Returns                                              |
| ---------------------------------------------------------- | ---------------------------------------------------- |
| `H3_CELL_AREA(cell, [unit])`                               | The area of a cell                                   |
| `H3_EDGE_LENGTH(edge, [unit])`                             | The length of a directed edge                        |
| `H3_GREAT_CIRCLE_DISTANCE(lat1, lng1, lat2, lng2, [unit])` | The distance between two points                      |
| `H3_GET_HEXAGON_AREA_AVG(res, [unit])`                     | The average area of a hexagon at a resolution        |
| `H3_GET_HEXAGON_EDGE_LENGTH_AVG(res, [unit])`              | The average length of a hexagon edge at a resolution |

## Miscellaneous

Each function is described in the [miscellaneous reference](docs/api/miscellaneous.md), with examples.

| Function                   | Returns                                                      |
| -------------------------- | ------------------------------------------------------------ |
| `H3_GET_NUM_CELLS(res)`    | The number of cells at a resolution                          |
| `H3_GET_RES0_CELLS()`      | Each of the 122 cells at resolution 0, in the cells below    |
| `H3_GET_PENTAGONS(res)`    | Each of the 12 pentagons at a resolution, in the cells below |
| `H3_DEGS_TO_RADS(degrees)` | An angle in radians                                          |
| `H3_RADS_TO_DEGS(radians)` | An angle in degrees                                          |
| `H3_VERSION()`             | The version of the H3 library                                |

# Conventions

- Latitude and longitude are in degrees, both as arguments and as results.
- H3 indexes are hexadecimal text, such as `8928308280fffff`, both as arguments and as results. A spreadsheet number cannot hold a 64-bit index.
- A function fails if an index is invalid or is the wrong kind, such as a directed edge where a cell is expected.
- A function returns a blank if any of its required arguments is a blank cell.
- A function that returns one value can be given ranges in place of single values. It then returns one result for each cell of the range, which is much faster than a formula in every row. Ranges given to one call must be the same size.
- A function that returns several values, such as `H3_GRID_DISK`, fills the cells below it.
- A function that takes a set of cells, such as `H3_COMPACT_CELLS`, takes it as a range. Blank cells in the range are left out.
- An argument in square brackets can be left out.
- Text results are WKT or GeoJSON, with the longitude first and coordinates to 15 significant digits.
- A result of more than 100,000 rows, or text longer than 32,767 characters, is an error.

# Development

See [DEVELOPMENT.md](DEVELOPMENT.md) for how to build and test, and how the code is laid out.

# License

Copyright (c) 2026 Isaac Brodsky

h3-spreadsheets is licensed under the [Apache 2.0 License](LICENSE).

The h3-js library is licensed under the [Apache 2.0 License](https://github.com/uber/h3-js/blob/master/LICENSE).

DGGRID Copyright (c) 2015 Southern Oregon University
