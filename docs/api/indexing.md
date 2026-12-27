# Indexing functions

These functions convert between points and cells. They follow the [H3 indexing functions](https://h3geo.org/docs/api/indexing).

Latitude and longitude are in degrees. In WKT and GeoJSON results the longitude comes first, and coordinates have 15 significant digits.

## H3_LATLNG_TO_CELL

```
H3_LATLNG_TO_CELL(lat, lng, res)
```

The cell that contains a point.

- `lat`, `lng`: the point, in degrees.
- `res`: the resolution of the cell, 0 to 15.
- Returns the cell, as text.
- Fails if `res` is not a whole number from 0 to 15.
- H3 function: [latLngToCell](https://h3geo.org/docs/api/indexing#latlngtocell)

```formula
=H3_LATLNG_TO_CELL(37.7759, -122.418, 9)
8928308280fffff
```

Given a column of latitudes and a column of longitudes, it returns a column of cells:

```formula
=H3_LATLNG_TO_CELL({37.7759; 0}, {-122.418; 0}, 9)
8928308280fffff
89754e64993ffff
```

```formula
=H3_LATLNG_TO_CELL(37.7759, -122.418, 16)
Error: H3_LATLNG_TO_CELL: Resolution argument was outside of acceptable range
```

## H3_CELL_TO_LAT

```
H3_CELL_TO_LAT(cell)
```

The latitude of the center of a cell.

- `cell`: a cell.
- Returns the latitude in degrees.
- `cell` is not checked to be valid. One that is not gives a meaningless result.
- H3 function: [cellToLatLng](https://h3geo.org/docs/api/indexing#celltolatlng)

```formula
=H3_CELL_TO_LAT("8928308280fffff")
37.77670234943569
```

## H3_CELL_TO_LNG

```
H3_CELL_TO_LNG(cell)
```

The longitude of the center of a cell.

- `cell`: a cell.
- Returns the longitude in degrees.
- `cell` is not checked to be valid. One that is not gives a meaningless result.
- H3 function: [cellToLatLng](https://h3geo.org/docs/api/indexing#celltolatlng)

```formula
=H3_CELL_TO_LNG("8928308280fffff")
-122.41845932318311
```

## H3_CELL_TO_LATLNG

```
H3_CELL_TO_LATLNG(cell)
```

The center of a cell, in two cells: the latitude, and the longitude in the cell to its right.

- `cell`: a cell. It must be a single cell, not a range. For a range, use [H3_CELL_TO_LAT](#h3_cell_to_lat) and [H3_CELL_TO_LNG](#h3_cell_to_lng).
- Returns the latitude and the longitude in degrees.
- H3 function: [cellToLatLng](https://h3geo.org/docs/api/indexing#celltolatlng)

```formula
=H3_CELL_TO_LATLNG("8928308280fffff")
37.77670234943569 | -122.41845932318311
```

## H3_CELL_TO_LATLNG_WKT

```
H3_CELL_TO_LATLNG_WKT(cell)
```

The center of a cell as a WKT `POINT`.

- `cell`: a cell.
- Returns text.
- H3 function: [cellToLatLng](https://h3geo.org/docs/api/indexing#celltolatlng)

```formula
=H3_CELL_TO_LATLNG_WKT("8928308280fffff")
POINT(-122.418459323183 37.7767023494357)
```

## H3_CELL_TO_LATLNG_GEOJSON

```
H3_CELL_TO_LATLNG_GEOJSON(cell)
```

The center of a cell as a GeoJSON `Point`.

- `cell`: a cell.
- Returns text.
- H3 function: [cellToLatLng](https://h3geo.org/docs/api/indexing#celltolatlng)

```formula
=H3_CELL_TO_LATLNG_GEOJSON("8928308280fffff")
{"type":"Point","coordinates":[-122.418459323183,37.7767023494357]}
```

## H3_CELL_TO_BOUNDARY

```
H3_CELL_TO_BOUNDARY(cell)
```

The corners of a cell, in a row for each corner: its latitude, and its longitude in the cell to the right.

- `cell`: a cell. It must be a single cell, not a range.
- Returns six rows for a hexagon. A pentagon has five, or more where its edges cross the edges of the icosahedron. The first corner is not repeated at the end.
- H3 function: [cellToBoundary](https://h3geo.org/docs/api/indexing#celltoboundary)

```formula
=H3_CELL_TO_BOUNDARY("8928308280fffff")
37.775197782893386 | -122.41719971841658
37.77688044840227 | -122.41612835779269
37.77838500493093 | -122.41738797617619
37.77820687262238 | -122.41971895414811
37.776524206993216 | -122.4207902454188
37.77501967379262 | -122.41953062807342
```

## H3_CELL_TO_BOUNDARY_WKT

```
H3_CELL_TO_BOUNDARY_WKT(cell)
```

The outline of a cell as a WKT `POLYGON`.

- `cell`: a cell.
- Returns text. The first point is repeated at the end, to close the ring.
- H3 function: [cellToBoundary](https://h3geo.org/docs/api/indexing#celltoboundary)

```formula
=H3_CELL_TO_BOUNDARY_WKT("8928308280fffff")
POLYGON((-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023,-122.417387976176 37.7783850049309,-122.419718954148 37.7782068726224,-122.420790245419 37.7765242069932,-122.419530628073 37.7750196737926,-122.417199718417 37.7751977828934))
```

## H3_CELL_TO_BOUNDARY_GEOJSON

```
H3_CELL_TO_BOUNDARY_GEOJSON(cell)
```

The outline of a cell as a GeoJSON `Polygon`.

- `cell`: a cell.
- Returns text. The first point is repeated at the end, to close the ring.
- H3 function: [cellToBoundary](https://h3geo.org/docs/api/indexing#celltoboundary)

```formula
=H3_CELL_TO_BOUNDARY_GEOJSON("8928308280fffff")
{"type":"Polygon","coordinates":[[[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023],[-122.417387976176,37.7783850049309],[-122.419718954148,37.7782068726224],[-122.420790245419,37.7765242069932],[-122.419530628073,37.7750196737926],[-122.417199718417,37.7751977828934]]]}
```
