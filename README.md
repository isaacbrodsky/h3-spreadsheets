# h3-spreadsheets

[![test](https://github.com/isaacbrodsky/h3-spreadsheets/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/isaacbrodsky/h3-spreadsheets/actions/workflows/test.yml)
[![codecov](https://codecov.io/gh/isaacbrodsky/h3-spreadsheets/branch/main/graph/badge.svg)](https://codecov.io/gh/isaacbrodsky/h3-spreadsheets)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![H3 Version](https://img.shields.io/badge/h3-v4.5.0-blue.svg)](https://github.com/uber/h3/releases/tag/v4.5.0)

[h3-spreadsheets](https://github.com/isaacbrodsky/h3-spreadsheets) provides the [H3](https://github.com/uber/h3) geospatial indexing functions as spreadsheet formulas, for Google Sheets, Excel and LibreOffice. The Google Sheets and Excel versions use [h3-js](https://github.com/uber/h3-js), and the LibreOffice version uses [h3-py](https://github.com/uber/h3-py).

Enter a formula in a cell:

```
=H3_LATLNG_TO_CELL(37.7759, -122.418, 9)
```

You should see `8928308280fffff` as the result.

# Google Sheets

1. Download `Code.js` from the [latest release](https://github.com/isaacbrodsky/h3-spreadsheets/releases/latest), or build it as described in [DEVELOPMENT.md](DEVELOPMENT.md).
2. In your spreadsheet, open Extensions > Apps Script.
3. Paste the contents of `Code.js` into a script file, replacing what is there, and save.
4. Back in the spreadsheet, enter a formula such as the one above.

The functions now work in that spreadsheet and in any copy of it. To update, paste the new `Code.js` over the old one.

# Excel

The same functions are available as an add-in for Excel on the web and Excel for Microsoft 365. The only difference is the name: Excel uses `H3GEO.` where Google Sheets uses `H3_`, so `H3_LATLNG_TO_CELL` is `=H3GEO.LATLNG_TO_CELL(37.7759, -122.418, 9)` in Excel. The function reference covers both.

To try it, serve the add-in's files over HTTPS and sideload `manifest.xml`. See [DEVELOPMENT.md](DEVELOPMENT.md#excel-add-in).

# LibreOffice

The same functions are available as an extension for LibreOffice Calc, with the same names as in Google Sheets.

1. Download the `.oxt` file from the [latest release](https://github.com/isaacbrodsky/h3-spreadsheets/releases/latest), or build it as described in [DEVELOPMENT.md](DEVELOPMENT.md#libreoffice-extension).
2. In LibreOffice, open Tools > Extensions, add the file, and restart LibreOffice.

It works on Windows, Linux and Macs with Apple silicon, if LibreOffice uses Python 3.10 or later. On anything else, installing it fails with a message.

On a Mac, LibreOffice 25.2.4 does not install the extension, and shows `Connector : couldn't connect to pipe`. LibreOffice 26.8.4 installs it.

Calc differs from the other spreadsheets in some ways:

- A formula that returns several values shows only the first. To see them all, select enough cells and enter it as an array formula, with Ctrl+Shift+Enter (Cmd+Shift+Enter on a Mac). For example, `=H3_GRID_DISK(A1; 1)` needs 7 cells in a column. To put the values in one cell, use `=TEXTJOIN(", "; 1; H3_GRID_DISK(A1; 1))`.
- Every error is `#VALUE!`, with no message.
- `TRUE` and `FALSE` results are 1 and 0. They work as conditions, as in `=IF(H3_IS_VALID_CELL(A1); ...)`.
- A reference to one blank cell counts as 0 where a number is expected, so `H3_LATLNG_TO_CELL(A1; B1; 9)` gives the cell at 0, 0 if `A1` and `B1` are blank. To get a blank, write each reference as a range: `H3_LATLNG_TO_CELL(A1:A1; B1:B1; 9)`. A blank in a range, or in place of an H3 index, gives a blank. `H3_IS_VALID_CELL` and the similar functions give 0 for a blank cell.

# Functions

Function names follow the [H3 API](https://h3geo.org/docs/api/indexing), in upper case with underscores and an `H3_` prefix (`H3GEO.` in Excel).

## Indexing

See the [indexing reference](docs/api/indexing.md) for details and examples.

| Function                                       | Returns                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| `H3_LATLNG_TO_CELL(lat, lng, res)`             | The cell containing a point                                       |
| `H3_CELL_TO_LAT(cell)`, `H3_CELL_TO_LNG(cell)` | The center of a cell                                              |
| `H3_CELL_TO_LATLNG(cell)`                      | The center of a cell: latitude and longitude, in two columns      |
| `H3_CELL_TO_LATLNG_WKT(cell)`                  | The center of a cell as a WKT `POINT`                             |
| `H3_CELL_TO_LATLNG_GEOJSON(cell)`              | The center of a cell as a GeoJSON `Point`                         |
| `H3_CELL_TO_BOUNDARY(cell)`                    | The corners of a cell, one row per corner: latitude and longitude |
| `H3_CELL_TO_BOUNDARY_WKT(cell)`                | The outline of a cell as a WKT `POLYGON`                          |
| `H3_CELL_TO_BOUNDARY_GEOJSON(cell)`            | The outline of a cell as a GeoJSON `Polygon`                      |

## Inspection

See the [inspection reference](docs/api/inspection.md) for details and examples.

| Function                                     | Returns                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| `H3_GET_RESOLUTION(cell)`                    | The resolution of a cell, 0 to 15                                           |
| `H3_GET_BASE_CELL_NUMBER(cell)`              | The base cell number of a cell, 0 to 121                                    |
| `H3_GET_INDEX_DIGIT(cell, res)`              | The index digit of a cell at a resolution, 0 to 7                           |
| `H3_CONSTRUCT_CELL(base_cell, [digit, ...])` | The cell with a given base cell number and digits, one digit per resolution |
| `H3_IS_VALID_CELL(value)`                    | `TRUE` if a value is a valid cell                                           |
| `H3_IS_VALID_INDEX(value)`                   | `TRUE` if a value is a valid cell, directed edge or vertex                  |
| `H3_IS_RES_CLASS_III(cell)`                  | `TRUE` if a cell's resolution has Class III orientation                     |
| `H3_IS_PENTAGON(cell)`                       | `TRUE` if a cell is a pentagon                                              |
| `H3_GET_ICOSAHEDRON_FACES(cell)`             | The icosahedron faces a cell intersects, 0 to 19, one per row               |

## Hierarchy

See the [hierarchy reference](docs/api/hierarchy.md) for details and examples.

| Function                                       | Returns                                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `H3_CELL_TO_PARENT(cell, [res])`               | The parent of a cell at a coarser resolution                                        |
| `H3_CELL_TO_CENTER_CHILD(cell, [res])`         | The center child of a cell at a finer resolution                                    |
| `H3_CELL_TO_CHILDREN_SIZE(cell, [res])`        | The number of children of a cell at a finer resolution                              |
| `H3_CELL_TO_CHILD_POS(child, parent_res)`      | The position of a cell among the children of its parent at `parent_res`             |
| `H3_CHILD_POS_TO_CELL(pos, parent, child_res)` | The child of `parent` at position `pos`                                             |
| `H3_CELL_TO_CHILDREN(cell, [res])`             | The children of a cell at a finer resolution, one per row                           |
| `H3_COMPACT_CELLS(cells)`                      | The smallest set of cells that covers the same area as the given cells, one per row |
| `H3_UNCOMPACT_CELLS(cells, res)`               | The cells at `res` that the given cells cover, one per row                          |

## Traversal

See the [traversal reference](docs/api/traversal.md) for details and examples.

| Function                                                               | Returns                                                                             |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `H3_GRID_DISTANCE(origin, destination)`                                | The distance between two cells, in cells                                            |
| `H3_ARE_NEIGHBOR_CELLS(origin, destination)`                           | `TRUE` if two cells share an edge                                                   |
| `H3_GRID_DISK(origin, k)`                                              | The cells within `k` cells of the origin, one per row                               |
| `H3_GRID_DISK_DISTANCES(origin, k)`                                    | The cells within `k` cells of the origin, each with its distance in the next column |
| `H3_GRID_RING(origin, k)`                                              | The cells exactly `k` cells away from the origin, one per row                       |
| `H3_GRID_PATH_CELLS(origin, destination)`                              | The cells on a path from one cell to another, one per row                           |
| `H3_CELL_TO_LOCAL_IJ(origin, cell)`                                    | The I and J coordinates of a cell relative to an origin, in two columns             |
| `H3_CELL_TO_LOCAL_I(origin, cell)`, `H3_CELL_TO_LOCAL_J(origin, cell)` | One coordinate of a cell relative to an origin                                      |
| `H3_LOCAL_IJ_TO_CELL(origin, i, j)`                                    | The cell at I and J coordinates relative to an origin                               |

## Directed edges

See the [directed edge reference](docs/api/directed-edges.md) for details and examples.

| Function                                         | Returns                                                                                  |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `H3_CELLS_TO_DIRECTED_EDGE(origin, destination)` | The directed edge from a cell to a neighbor                                              |
| `H3_IS_VALID_DIRECTED_EDGE(value)`               | `TRUE` if a value is a valid directed edge                                               |
| `H3_GET_DIRECTED_EDGE_ORIGIN(edge)`              | The origin cell of a directed edge                                                       |
| `H3_GET_DIRECTED_EDGE_DESTINATION(edge)`         | The destination cell of a directed edge                                                  |
| `H3_REVERSE_DIRECTED_EDGE(edge)`                 | The same edge in the opposite direction                                                  |
| `H3_DIRECTED_EDGE_TO_CELLS(edge)`                | The origin and destination cells of a directed edge, in two columns                      |
| `H3_ORIGIN_TO_DIRECTED_EDGES(origin)`            | The directed edges from a cell, one per row                                              |
| `H3_DIRECTED_EDGE_TO_BOUNDARY(edge)`             | The points of the boundary of a directed edge, one row per point: latitude and longitude |
| `H3_DIRECTED_EDGE_TO_BOUNDARY_WKT(edge)`         | The boundary of a directed edge as a WKT `LINESTRING`                                    |
| `H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON(edge)`     | The boundary of a directed edge as a GeoJSON `LineString`                                |

## Vertexes

See the [vertex reference](docs/api/vertexes.md) for details and examples.

| Function                                               | Returns                                                          |
| ------------------------------------------------------ | ---------------------------------------------------------------- |
| `H3_CELL_TO_VERTEX(cell, vertex_num)`                  | One vertex of a cell                                             |
| `H3_CELL_TO_VERTEXES(cell)`                            | The vertexes of a cell, one per row                              |
| `H3_VERTEX_TO_LAT(vertex)`, `H3_VERTEX_TO_LNG(vertex)` | The position of a vertex                                         |
| `H3_VERTEX_TO_LATLNG(vertex)`                          | The position of a vertex: latitude and longitude, in two columns |
| `H3_VERTEX_TO_LATLNG_WKT(vertex)`                      | The position of a vertex as a WKT `POINT`                        |
| `H3_VERTEX_TO_LATLNG_GEOJSON(vertex)`                  | The position of a vertex as a GeoJSON `Point`                    |
| `H3_IS_VALID_VERTEX(value)`                            | `TRUE` if a value is a valid vertex                              |

## Regions

See the [region reference](docs/api/regions.md) for details and examples.

| Function                                                                | Returns                                                                |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `H3_POLYGON_WKT_TO_CELLS(wkt, res)`                                     | The cells whose centers are in a WKT `POLYGON`, one per row            |
| `H3_POLYGON_GEOJSON_TO_CELLS(geojson, res)`                             | The cells whose centers are in a GeoJSON `Polygon`, one per row        |
| `H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL(wkt, res, [containment])`         | The cells in a WKT `POLYGON`, chosen by `containment`, one per row     |
| `H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL(geojson, res, [containment])` | The cells in a GeoJSON `Polygon`, chosen by `containment`, one per row |
| `H3_CELLS_TO_MULTI_POLYGON_WKT(cells)`                                  | The outline of a set of cells as a WKT `MULTIPOLYGON`                  |
| `H3_CELLS_TO_MULTI_POLYGON_GEOJSON(cells)`                              | The outline of a set of cells as a GeoJSON `MultiPolygon`              |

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

See the [miscellaneous reference](docs/api/miscellaneous.md) for details and examples.

| Function                   | Returns                                       |
| -------------------------- | --------------------------------------------- |
| `H3_GET_NUM_CELLS(res)`    | The number of cells at a resolution           |
| `H3_GET_RES0_CELLS()`      | The 122 cells at resolution 0, one per row    |
| `H3_GET_PENTAGONS(res)`    | The 12 pentagons at a resolution, one per row |
| `H3_DEGS_TO_RADS(degrees)` | An angle converted from degrees to radians    |
| `H3_RADS_TO_DEGS(radians)` | An angle converted from radians to degrees    |
| `H3_VERSION()`             | The version of the H3 library                 |

# Conventions

- Latitude and longitude are in degrees, both as arguments and as results.
- H3 indexes are hexadecimal text, such as `8928308280fffff`, because a spreadsheet number cannot hold a 64-bit index.
- A function fails if an index is invalid or is the wrong kind, such as a directed edge where a cell is expected.
- A function returns a blank if any required argument is blank.
- A function that returns one value also accepts ranges in place of single values. It then returns one result for each value in the range, which is much faster than a formula in every row. All ranges in a call must be the same size.
- A function that returns several values, such as `H3_GRID_DISK`, fills the rows below the formula.
- A function that takes a set of cells, such as `H3_COMPACT_CELLS`, takes a range. Blanks in the range are ignored.
- Arguments in square brackets are optional.
- WKT and GeoJSON results put the longitude first and round coordinates to 15 significant digits.
- A function fails if its result has more than 100,000 rows or is text longer than 32,767 characters.

# Development

See [DEVELOPMENT.md](DEVELOPMENT.md) to build, test and find your way around the code.

# License

Copyright (c) 2026 Isaac Brodsky

h3-spreadsheets is licensed under the [Apache 2.0 License](LICENSE).

The h3-js library is also licensed under the [Apache 2.0 License](https://github.com/uber/h3-js/blob/master/LICENSE).

DGGRID Copyright (c) 2015 Southern Oregon University
