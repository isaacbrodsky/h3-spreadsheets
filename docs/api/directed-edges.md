# Directed edge functions

A directed edge is an index for the step from one cell to a neighboring cell. These functions follow the [H3 directed edge functions](https://h3geo.org/docs/api/uniedge).

A directed edge is text, as a cell is. The functions that take one fail with "Directed edge argument was not valid" when they are given another kind of index.

`H3_ARE_NEIGHBOR_CELLS` is with the [traversal functions](traversal.md#h3_are_neighbor_cells), and `H3_EDGE_LENGTH` is with the [measurement functions](measurement.md#h3_edge_length).

## H3_CELLS_TO_DIRECTED_EDGE

```
H3_CELLS_TO_DIRECTED_EDGE(origin, destination)
```

The directed edge from a cell to a neighboring cell.

- `origin`: the cell the edge is from.
- `destination`: the cell the edge is to.
- Returns the directed edge, as text.
- Fails if the cells are not neighbors.
- H3 function: [cellsToDirectedEdge](https://h3geo.org/docs/api/uniedge#cellstodirectededge)

```formula
=H3_CELLS_TO_DIRECTED_EDGE("8928308280fffff", "8928308280bffff")
16928308280fffff
```

## H3_IS_VALID_DIRECTED_EDGE

```
H3_IS_VALID_DIRECTED_EDGE(value)
```

Whether a value is a valid directed edge.

- `value`: any value.
- Returns `TRUE` or `FALSE`. A value that is not text is not a valid directed edge.
- H3 function: [isValidDirectedEdge](https://h3geo.org/docs/api/uniedge#isvaliddirectededge)

```formula
=H3_IS_VALID_DIRECTED_EDGE("16928308280fffff")
TRUE
```

```formula
=H3_IS_VALID_DIRECTED_EDGE("8928308280fffff")
FALSE
```

## H3_GET_DIRECTED_EDGE_ORIGIN

```
H3_GET_DIRECTED_EDGE_ORIGIN(edge)
```

The cell a directed edge is from.

- `edge`: a directed edge.
- Returns the cell, as text.
- H3 function: [getDirectedEdgeOrigin](https://h3geo.org/docs/api/uniedge#getdirectededgeorigin)

```formula
=H3_GET_DIRECTED_EDGE_ORIGIN("16928308280fffff")
8928308280fffff
```

## H3_GET_DIRECTED_EDGE_DESTINATION

```
H3_GET_DIRECTED_EDGE_DESTINATION(edge)
```

The cell a directed edge is to.

- `edge`: a directed edge.
- Returns the cell, as text.
- H3 function: [getDirectedEdgeDestination](https://h3geo.org/docs/api/uniedge#getdirectededgedestination)

```formula
=H3_GET_DIRECTED_EDGE_DESTINATION("16928308280fffff")
8928308280bffff
```

## H3_REVERSE_DIRECTED_EDGE

```
H3_REVERSE_DIRECTED_EDGE(edge)
```

The directed edge between the same two cells in the other direction.

- `edge`: a directed edge.
- Returns the directed edge, as text.
- H3 function: [reverseDirectedEdge](https://h3geo.org/docs/api/uniedge#reversedirectededge)

```formula
=H3_REVERSE_DIRECTED_EDGE("16928308280fffff")
11928308280bffff
```

## H3_DIRECTED_EDGE_TO_CELLS

```
H3_DIRECTED_EDGE_TO_CELLS(edge)
```

The two cells of a directed edge, in two cells: the origin, and the destination in the cell to its right.

- `edge`: a directed edge. It must be a single value, not a range. For a range, use [H3_GET_DIRECTED_EDGE_ORIGIN](#h3_get_directed_edge_origin) and [H3_GET_DIRECTED_EDGE_DESTINATION](#h3_get_directed_edge_destination).
- Returns two cells, as text.
- H3 function: [directedEdgeToCells](https://h3geo.org/docs/api/uniedge#directededgetocells)

```formula
=H3_DIRECTED_EDGE_TO_CELLS("16928308280fffff")
8928308280fffff | 8928308280bffff
```

## H3_ORIGIN_TO_DIRECTED_EDGES

```
H3_ORIGIN_TO_DIRECTED_EDGES(origin)
```

The directed edges from a cell to each of its neighbors, in the cells below the formula.

- `origin`: a cell. It must be a single cell, not a range.
- Returns a row for each directed edge: six for a hexagon, and five for a pentagon.
- `origin` is not checked to be valid. One that is not gives meaningless results.
- H3 function: [originToDirectedEdges](https://h3geo.org/docs/api/uniedge#origintodirectededges)

```formula
=H3_ORIGIN_TO_DIRECTED_EDGES("8928308280fffff")
11928308280fffff
12928308280fffff
13928308280fffff
14928308280fffff
15928308280fffff
16928308280fffff
```

## H3_DIRECTED_EDGE_TO_BOUNDARY

```
H3_DIRECTED_EDGE_TO_BOUNDARY(edge)
```

The points of the line between the two cells of a directed edge, in a row for each point: its latitude, and its longitude in the cell to the right.

- `edge`: a directed edge. It must be a single value, not a range.
- Returns two rows. An edge of a pentagon can have a third, where it crosses an edge of the icosahedron.
- H3 function: [directedEdgeToBoundary](https://h3geo.org/docs/api/uniedge#directededgetoboundary)

```formula
=H3_DIRECTED_EDGE_TO_BOUNDARY("16928308280fffff")
37.775197782893386 | -122.41719971841658
37.77688044840227 | -122.41612835779269
```

## H3_DIRECTED_EDGE_TO_BOUNDARY_WKT

```
H3_DIRECTED_EDGE_TO_BOUNDARY_WKT(edge)
```

The line between the two cells of a directed edge, as a WKT `LINESTRING`.

- `edge`: a directed edge.
- Returns text.
- H3 function: [directedEdgeToBoundary](https://h3geo.org/docs/api/uniedge#directededgetoboundary)

```formula
=H3_DIRECTED_EDGE_TO_BOUNDARY_WKT("16928308280fffff")
LINESTRING(-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023)
```

## H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON

```
H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON(edge)
```

The line between the two cells of a directed edge, as a GeoJSON `LineString`.

- `edge`: a directed edge.
- Returns text.
- H3 function: [directedEdgeToBoundary](https://h3geo.org/docs/api/uniedge#directededgetoboundary)

```formula
=H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON("16928308280fffff")
{"type":"LineString","coordinates":[[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023]]}
```
