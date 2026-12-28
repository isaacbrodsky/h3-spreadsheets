# Vertex functions

A vertex is an index for a corner of a cell. The cells that meet at a corner share its vertex. These functions follow the [H3 vertex functions](https://h3geo.org/docs/api/vertex).

A vertex is text, as a cell is.

## H3_CELL_TO_VERTEX

```
H3_CELL_TO_VERTEX(cell, vertex_num)
```

One of the vertexes of a cell.

- `cell`: a cell.
- `vertex_num`: which vertex, from 0 to 5, or from 0 to 4 for a pentagon.
- Returns the vertex, as text.
- Fails if `vertex_num` is out of range.
- H3 function: [cellToVertex](https://h3geo.org/docs/api/vertex#celltovertex)

```formula
=H3_CELL_TO_VERTEX("8928308280fffff", 0)
229283082803ffff
```

## H3_CELL_TO_VERTEXES

```
H3_CELL_TO_VERTEXES(cell)
```

The vertexes of a cell, in the cells below the formula.

- `cell`: a cell. It must be a single value, not a range.
- Returns a row for each vertex: six for a hexagon and five for a pentagon. They are in the order of `vertex_num` in [H3_CELL_TO_VERTEX](#h3_cell_to_vertex), which is also the order of the corners from [H3_CELL_TO_BOUNDARY](indexing.md#h3_cell_to_boundary). A boundary can have more points between the corners.
- H3 function: [cellToVertexes](https://h3geo.org/docs/api/vertex#celltovertexes)

```formula
=H3_CELL_TO_VERTEXES("8928308280fffff")
229283082803ffff
23928308280bffff
22928308280fffff
23928308280fffff
229283082807ffff
239283082803ffff
```

## H3_VERTEX_TO_LAT

```
H3_VERTEX_TO_LAT(vertex)
```

The latitude of a vertex.

- `vertex`: a vertex.
- Returns the latitude in degrees.
- H3 function: [vertexToLatLng](https://h3geo.org/docs/api/vertex#vertextolatlng)

```formula
=H3_VERTEX_TO_LAT("229283082803ffff")
37.775197782893386
```

## H3_VERTEX_TO_LNG

```
H3_VERTEX_TO_LNG(vertex)
```

The longitude of a vertex.

- `vertex`: a vertex.
- Returns the longitude in degrees.
- H3 function: [vertexToLatLng](https://h3geo.org/docs/api/vertex#vertextolatlng)

```formula
=H3_VERTEX_TO_LNG("229283082803ffff")
-122.41719971841658
```

## H3_VERTEX_TO_LATLNG

```
H3_VERTEX_TO_LATLNG(vertex)
```

The position of a vertex, in two cells: the latitude, and the longitude in the cell to its right.

- `vertex`: a vertex. It must be a single value, not a range. For a range, use [H3_VERTEX_TO_LAT](#h3_vertex_to_lat) and [H3_VERTEX_TO_LNG](#h3_vertex_to_lng).
- Returns the latitude and the longitude in degrees.
- H3 function: [vertexToLatLng](https://h3geo.org/docs/api/vertex#vertextolatlng)

```formula
=H3_VERTEX_TO_LATLNG("229283082803ffff")
37.775197782893386 | -122.41719971841658
```

## H3_VERTEX_TO_LATLNG_WKT

```
H3_VERTEX_TO_LATLNG_WKT(vertex)
```

The position of a vertex as a WKT `POINT`.

- `vertex`: a vertex.
- Returns text.
- H3 function: [vertexToLatLng](https://h3geo.org/docs/api/vertex#vertextolatlng)

```formula
=H3_VERTEX_TO_LATLNG_WKT("229283082803ffff")
POINT(-122.417199718417 37.7751977828934)
```

## H3_VERTEX_TO_LATLNG_GEOJSON

```
H3_VERTEX_TO_LATLNG_GEOJSON(vertex)
```

The position of a vertex as a GeoJSON `Point`.

- `vertex`: a vertex.
- Returns text.
- H3 function: [vertexToLatLng](https://h3geo.org/docs/api/vertex#vertextolatlng)

```formula
=H3_VERTEX_TO_LATLNG_GEOJSON("229283082803ffff")
{"type":"Point","coordinates":[-122.417199718417,37.7751977828934]}
```

## H3_IS_VALID_VERTEX

```
H3_IS_VALID_VERTEX(value)
```

Whether a value is a valid vertex.

- `value`: any value.
- Returns `TRUE` or `FALSE`. Anything other than text is `FALSE`. A blank gives a blank.
- H3 function: [isValidVertex](https://h3geo.org/docs/api/vertex#isvalidvertex)

```formula
=H3_IS_VALID_VERTEX("229283082803ffff")
TRUE
```
