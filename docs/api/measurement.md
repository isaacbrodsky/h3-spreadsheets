# Measurement functions

These functions return areas, lengths and distances. They follow the [H3 measurement functions](https://h3geo.org/docs/api/misc).

Each takes an optional unit as its last argument:

| Unit                           | For lengths | For areas  |
| ------------------------------ | ----------- | ---------- |
| Kilometers (the default)       | `"km"`      | `"km^2"`   |
| Meters                         | `"m"`       | `"m^2"`    |
| Radians (not for the averages) | `"rads"`    | `"rads^2"` |

Units can be in upper or lower case, and an area unit can be written without the `^`, as in `"km2"`.

## H3_CELL_AREA

```
H3_CELL_AREA(cell, [unit])
```

The area of a cell. Cells at the same resolution differ in area by up to a factor of two. For the average, see [H3_GET_HEXAGON_AREA_AVG](#h3_get_hexagon_area_avg).

- `cell`: a cell.
- `unit`: `"km^2"`, `"m^2"` or `"rads^2"`. Defaults to square kilometers.
- Returns the area, in that unit.
- Fails if `unit` is not one of the units above.
- H3 function: [cellArea](https://h3geo.org/docs/api/misc#cellareakm2)

```formula
=H3_CELL_AREA("8928308280fffff")
0.1093981886467751
```

In square meters:

```formula
=H3_CELL_AREA("8928308280fffff", "m^2")
109398.1886467751
```

## H3_EDGE_LENGTH

```
H3_EDGE_LENGTH(edge, [unit])
```

The length of a [directed edge](directed-edges.md).

- `edge`: a directed edge.
- `unit`: `"km"`, `"m"` or `"rads"`. Defaults to kilometers.
- Returns the length, in that unit.
- Fails if `unit` is not one of the units above.
- H3 function: [edgeLength](https://h3geo.org/docs/api/misc#edgelengthkm)

```formula
=H3_EDGE_LENGTH("16928308280fffff", "m")
209.4620748143499
```

## H3_GREAT_CIRCLE_DISTANCE

```
H3_GREAT_CIRCLE_DISTANCE(lat1, lng1, lat2, lng2, [unit])
```

The great-circle distance between two points, calculated with the haversine formula.

- `lat1`, `lng1`: the first point, in degrees.
- `lat2`, `lng2`: the second point, in degrees.
- `unit`: `"km"`, `"m"` or `"rads"`. Defaults to kilometers.
- Returns the distance, in that unit.
- Fails if `unit` is not one of the units above.
- H3 function: [greatCircleDistance](https://h3geo.org/docs/api/misc#greatcircledistancekm)

From San Francisco to New York:

```formula
=H3_GREAT_CIRCLE_DISTANCE(37.7749, -122.4194, 40.7128, -74.006)
4129.090819056859
```

## H3_GET_HEXAGON_AREA_AVG

```
H3_GET_HEXAGON_AREA_AVG(res, [unit])
```

The average area of a hexagon at a resolution. Pentagons are excluded from the average.

- `res`: the resolution, 0 to 15.
- `unit`: `"km^2"` or `"m^2"`. Defaults to square kilometers.
- Returns the area, in that unit.
- Fails if `res` is not a whole number from 0 to 15, or `unit` is not one of the units above.
- H3 function: [getHexagonAreaAvg](https://h3geo.org/docs/api/misc#gethexagonareaavgkm2)

```formula
=H3_GET_HEXAGON_AREA_AVG(9)
0.1053325134272067
```

## H3_GET_HEXAGON_EDGE_LENGTH_AVG

```
H3_GET_HEXAGON_EDGE_LENGTH_AVG(res, [unit])
```

The average length of a hexagon edge at a resolution. Pentagons are excluded from the average.

- `res`: the resolution, 0 to 15.
- `unit`: `"km"` or `"m"`. Defaults to kilometers.
- Returns the length, in that unit.
- Fails if `res` is not a whole number from 0 to 15, or `unit` is not one of the units above.
- H3 function: [getHexagonEdgeLengthAvg](https://h3geo.org/docs/api/misc#gethexagonedgelengthavgkm)

```formula
=H3_GET_HEXAGON_EDGE_LENGTH_AVG(9, "m")
200.7861476
```
