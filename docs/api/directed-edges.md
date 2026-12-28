# Directed edge functions

A directed edge is an index that identifies the edge from one cell to a neighboring cell. These functions follow the [H3 directed edge functions](https://h3geo.org/docs/api/uniedge).

Like a cell, a directed edge is text.

`H3_ARE_NEIGHBOR_CELLS` is listed with the [traversal functions](traversal.md#h3_are_neighbor_cells) and `H3_EDGE_LENGTH` with the [measurement functions](measurement.md#h3_edge_length).

## H3_CELLS_TO_DIRECTED_EDGE

```
H3_CELLS_TO_DIRECTED_EDGE(origin, destination)
```

The directed edge from a cell to a neighboring cell.

- `origin`: the origin cell.
- `destination`: the destination cell, a neighbor of the origin.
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
- Returns `TRUE` or `FALSE`. Anything other than text is `FALSE`. A blank gives a blank.
- H3 function: [isValidDirectedEdge](https://h3geo.org/docs/api/uniedge#isvaliddirectededge)

```formula
=H3_IS_VALID_DIRECTED_EDGE("16928308280fffff")
TRUE
```

A cell is not a directed edge:

```formula
=H3_IS_VALID_DIRECTED_EDGE("8928308280fffff")
FALSE
```

## H3_GET_DIRECTED_EDGE_ORIGIN

```
H3_GET_DIRECTED_EDGE_ORIGIN(edge)
```

The origin cell of a directed edge.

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

The destination cell of a directed edge.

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

The directed edge between the same two cells in the opposite direction.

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

The origin and destination cells of a directed edge, in two columns: origin, then destination.

- `edge`: a directed edge. It must be a single value, not a range. For a range, use [H3_GET_DIRECTED_EDGE_ORIGIN](#h3_get_directed_edge_origin) and [H3_GET_DIRECTED_EDGE_DESTINATION](#h3_get_directed_edge_destination).
- Returns the two cells, as text.
- H3 function: [directedEdgeToCells](https://h3geo.org/docs/api/uniedge#directededgetocells)

```formula
=H3_DIRECTED_EDGE_TO_CELLS("16928308280fffff")
8928308280fffff | 8928308280bffff
```

## H3_ORIGIN_TO_DIRECTED_EDGES

```
H3_ORIGIN_TO_DIRECTED_EDGES(origin)
```

The directed edges from a cell to each of its neighbors, one per row.

- `origin`: a cell. It must be a single value, not a range.
- Returns a row for each directed edge: six for a hexagon and five for a pentagon.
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

The points of the boundary of a directed edge, one row per point, in two columns: latitude, then longitude. The boundary is the line where the two cells of the edge meet.

- `edge`: a directed edge. It must be a single value, not a range.
- Returns two rows, or three for an edge that crosses an edge of the icosahedron.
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

The boundary of a directed edge as a WKT `LINESTRING`.

- `edge`: a directed edge.
- Returns the WKT, as text.
- H3 function: [directedEdgeToBoundary](https://h3geo.org/docs/api/uniedge#directededgetoboundary)

```formula
=H3_DIRECTED_EDGE_TO_BOUNDARY_WKT("16928308280fffff")
LINESTRING(-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023)
```

## H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON

```
H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON(edge)
```

The boundary of a directed edge as a GeoJSON `LineString`.

- `edge`: a directed edge.
- Returns the GeoJSON, as text.
- H3 function: [directedEdgeToBoundary](https://h3geo.org/docs/api/uniedge#directededgetoboundary)

```formula
=H3_DIRECTED_EDGE_TO_BOUNDARY_GEOJSON("16928308280fffff")
{"type":"LineString","coordinates":[[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023]]}
```
