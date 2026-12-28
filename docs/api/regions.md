# Region functions

These functions convert between polygons and the cells that cover them. They follow the [H3 region functions](https://h3geo.org/docs/api/regions).

Polygons are text, as WKT or GeoJSON, with the longitude before the latitude in each point. `H3_CELL_TO_BOUNDARY_WKT` and `H3_CELL_TO_BOUNDARY_GEOJSON`, with the [indexing functions](indexing.md), give the polygon of one cell.

## H3_POLYGON_WKT_TO_CELLS

```
H3_POLYGON_WKT_TO_CELLS(wkt, res)
```

The cells whose centers are in a polygon, in the cells below the formula.

- `wkt`: a WKT `POLYGON` or `MULTIPOLYGON`, such as `POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8,-122.5 37.7))`. It must be a single value, not a range. Rings after the first are holes. The last point of a ring is optional when it repeats the first.
- `res`: the resolution of the cells, 0 to 15.
- Returns a row for each cell, in no particular order.
- A polygon that spans more than 180 degrees of longitude is taken to cross the antimeridian, as H3 takes it.
- Fails if the text is not a WKT `POLYGON` or `MULTIPOLYGON`, or if the polygon has more than 100,000 cells at the resolution.
- `POLYGON EMPTY` gives no cells.
- H3 function: [polygonToCells](https://h3geo.org/docs/api/regions#polygontocells)

```formula
=H3_POLYGON_WKT_TO_CELLS("POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8,-122.5 37.7))", 6)
862830957ffffff
862830807ffffff
86283095fffffff
862830827ffffff
86283082fffffff
```

The cells of a cell's own outline, at one resolution finer, are its children:

```formula
=H3_POLYGON_WKT_TO_CELLS(H3_CELL_TO_BOUNDARY_WKT("8928308280fffff"), 10)
8a28308280d7fff
8a28308280effff
8a28308280c7fff
8a28308280dffff
8a28308280f7fff
8a28308280cffff
8a28308280e7fff
```

## H3_POLYGON_GEOJSON_TO_CELLS

```
H3_POLYGON_GEOJSON_TO_CELLS(geojson, res)
```

The cells whose centers are in a polygon, in the cells below the formula. This is [H3_POLYGON_WKT_TO_CELLS](#h3_polygon_wkt_to_cells) for a polygon that is GeoJSON.

- `geojson`: a GeoJSON `Polygon` or `MultiPolygon`, such as `{"type":"Polygon","coordinates":[[[-122.5,37.7],[-122.3,37.7],[-122.3,37.8],[-122.5,37.8],[-122.5,37.7]]]}`. A `Feature` with one of those as its geometry is also accepted. It must be a single value, not a range.
- `res`: the resolution of the cells, 0 to 15.
- Returns a row for each cell, in no particular order.
- Fails if the text is not a GeoJSON `Polygon` or `MultiPolygon`, or if the polygon has more than 100,000 cells at the resolution.
- H3 function: [polygonToCells](https://h3geo.org/docs/api/regions#polygontocells)

In a formula, each quotation mark inside text is written twice:

```formula
=H3_POLYGON_GEOJSON_TO_CELLS("{""type"":""Polygon"",""coordinates"":[[[-122.5,37.7],[-122.3,37.7],[-122.3,37.8],[-122.5,37.8],[-122.5,37.7]]]}", 5)
85283083fffffff
```

## H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL

```
H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL(wkt, res, [containment])
```

The cells in a polygon, with a choice of which cells count as in it. It is experimental in H3, and can change between versions of H3.

- `wkt`: a WKT `POLYGON` or `MULTIPOLYGON`, as for [H3_POLYGON_WKT_TO_CELLS](#h3_polygon_wkt_to_cells).
- `res`: the resolution of the cells, 0 to 15.
- `containment`: which cells are in the polygon.
  - `"center"`: the cells whose centers are in the polygon. This is what is used when there is no `containment`.
  - `"full"`: the cells that are wholly in the polygon.
  - `"overlapping"`: the cells that are at least partly in the polygon.
  - `"overlapping_bbox"`: the cells whose bounding boxes are at least partly in the polygon.

  The names that other H3 bindings use for these are accepted too, such as `"overlap"` and `"CONTAINMENT_FULL"`.

- Returns a row for each cell, in no particular order.
- Fails if the text is not a WKT `POLYGON` or `MULTIPOLYGON`, if `containment` is not one of the values above, or if the polygon has more than 100,000 cells at the resolution. `"full"` also fails for a polygon whose bounding box has more than about 1,000,000 cells.
- H3 function: [polygonToCellsExperimental](https://h3geo.org/docs/api/regions#polygontocellsexperimental)

Only the child at the center of a cell is wholly inside it:

```formula
=H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL(H3_CELL_TO_BOUNDARY_WKT("8928308280fffff"), 10, "full")
8a28308280c7fff
```

## H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL

```
H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL(geojson, res, [containment])
```

The cells in a polygon, with a choice of which cells count as in it. This is [H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL](#h3_polygon_wkt_to_cells_experimental) for a polygon that is GeoJSON.

- `geojson`: a GeoJSON `Polygon` or `MultiPolygon`, as for [H3_POLYGON_GEOJSON_TO_CELLS](#h3_polygon_geojson_to_cells).
- `res`: the resolution of the cells, 0 to 15.
- `containment`: `"center"`, `"full"`, `"overlapping"` or `"overlapping_bbox"`. Without it, `"center"`.
- Returns a row for each cell, in no particular order.
- Fails if the text is not a GeoJSON `Polygon` or `MultiPolygon`, if `containment` is not one of the values above, or if the polygon has more than 100,000 cells at the resolution. `"full"` also fails for a polygon whose bounding box has more than about 1,000,000 cells.
- H3 function: [polygonToCellsExperimental](https://h3geo.org/docs/api/regions#polygontocellsexperimental)

```formula
=H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL(H3_CELL_TO_BOUNDARY_GEOJSON("8928308280fffff"), 10, "full")
8a28308280c7fff
```

## H3_CELLS_TO_MULTI_POLYGON_WKT

```
H3_CELLS_TO_MULTI_POLYGON_WKT(cells)
```

The outline of a set of cells, as a WKT `MULTIPOLYGON`. Cells that touch are merged into one polygon, and a gap that the cells surround is a hole in it.

- `cells`: a range of cells, all at one resolution, with no cell twice. Blank cells in the range are left out.
- Returns text.
- Fails if the cells are at different resolutions, if a cell is there twice, or if the text would be longer than 32,767 characters.
- H3 function: [cellsToMultiPolygon](https://h3geo.org/docs/api/regions#cellstolinkedmultipolygon--cellstomultipolygon)

```formula
=H3_CELLS_TO_MULTI_POLYGON_WKT({"8928308280fffff"; "89283082847ffff"})
MULTIPOLYGON(((-122.41272589078 37.7787411391079,-122.413797349254 37.7770585038902,-122.41253776966 37.7755538706661,-122.410206730573 37.7757318493326,-122.409135202758 37.7774144844194,-122.410394783368 37.778919140971,-122.41272589078 37.7787411391079)),((-122.419718954148 37.7782068726224,-122.420790245419 37.7765242069932,-122.419530628073 37.7750196737926,-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023,-122.417387976176 37.7783850049309,-122.419718954148 37.7782068726224)))
```

## H3_CELLS_TO_MULTI_POLYGON_GEOJSON

```
H3_CELLS_TO_MULTI_POLYGON_GEOJSON(cells)
```

The outline of a set of cells, as a GeoJSON `MultiPolygon`. Cells that touch are merged into one polygon, and a gap that the cells surround is a hole in it.

- `cells`: a range of cells, all at one resolution, with no cell twice. Blank cells in the range are left out.
- Returns text.
- Fails if the cells are at different resolutions, if a cell is there twice, or if the text would be longer than 32,767 characters.
- H3 function: [cellsToMultiPolygon](https://h3geo.org/docs/api/regions#cellstolinkedmultipolygon--cellstomultipolygon)

```formula
=H3_CELLS_TO_MULTI_POLYGON_GEOJSON("8928308280fffff")
{"type":"MultiPolygon","coordinates":[[[[-122.419718954148,37.7782068726224],[-122.420790245419,37.7765242069932],[-122.419530628073,37.7750196737926],[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023],[-122.417387976176,37.7783850049309],[-122.419718954148,37.7782068726224]]]]}
```
