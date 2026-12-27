# Measurement functions

These functions give areas, lengths and distances. They follow the [H3 measurement functions](https://h3geo.org/docs/api/misc).

Each takes a unit as its last argument, which can be left out:

| Unit                                             | For lengths | For areas |
| ------------------------------------------------ | ----------- | --------- |
| Kilometers, which is the unit when none is given | `"km"`      | `"km2"`   |
| Meters                                           | `"m"`       | `"m2"`    |
| Radians                                          | `"rads"`    | `"rads2"` |

A unit can be in upper case, and an area unit can be written with a `^`, as in `"km^2"`.

## H3_CELL_AREA

```
H3_CELL_AREA(cell, [unit])
```

The area of a cell. Cells at one resolution differ in area, by up to a factor of two. This is the area of this cell.

- `cell`: a cell.
- `unit`: `"km2"`, `"m2"` or `"rads2"`. Without it, square kilometers.
- Returns the area.
- Fails if the unit is not one of those.
- H3 function: [cellArea](https://h3geo.org/docs/api/misc#cellareakm2)

```formula
=H3_CELL_AREA("8928308280fffff")
0.1093981886467751
```

```formula
=H3_CELL_AREA("8928308280fffff", "m2")
109398.1886467751
```

## H3_EDGE_LENGTH

```
H3_EDGE_LENGTH(edge, [unit])
```

The length of a [directed edge](directed-edges.md).

- `edge`: a directed edge.
- `unit`: `"km"`, `"m"` or `"rads"`. Without it, kilometers.
- Returns the length.
- Fails if `edge` is not a valid directed edge, or the unit is not one of those.
- H3 function: [edgeLength](https://h3geo.org/docs/api/misc#edgelengthkm)

```formula
=H3_EDGE_LENGTH("16928308280fffff", "m")
209.4620748143499
```

## H3_GREAT_CIRCLE_DISTANCE

```
H3_GREAT_CIRCLE_DISTANCE(lat1, lng1, lat2, lng2, [unit])
```

The distance between two points over the surface of the earth, by the haversine formula.

- `lat1`, `lng1`: one point, in degrees.
- `lat2`, `lng2`: the other point, in degrees.
- `unit`: `"km"`, `"m"` or `"rads"`. Without it, kilometers.
- Returns the distance.
- Fails if the unit is not one of those.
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

The average area of a hexagon at a resolution. Pentagons are left out of the average.

- `res`: the resolution, 0 to 15.
- `unit`: `"km2"` or `"m2"`. Without it, square kilometers.
- Returns the area.
- Fails if `res` is not a whole number from 0 to 15, or the unit is not one of those.
- H3 function: [getHexagonAreaAvg](https://h3geo.org/docs/api/misc#gethexagonareaavgkm2)

```formula
=H3_GET_HEXAGON_AREA_AVG(9)
0.1053325134272067
```

## H3_GET_HEXAGON_EDGE_LENGTH_AVG

```
H3_GET_HEXAGON_EDGE_LENGTH_AVG(res, [unit])
```

The average length of an edge of a hexagon at a resolution. Pentagons are left out of the average.

- `res`: the resolution, 0 to 15.
- `unit`: `"km"` or `"m"`. Without it, kilometers.
- Returns the length.
- Fails if `res` is not a whole number from 0 to 15, or the unit is not one of those.
- H3 function: [getHexagonEdgeLengthAvg](https://h3geo.org/docs/api/misc#gethexagonedgelengthavgkm)

```formula
=H3_GET_HEXAGON_EDGE_LENGTH_AVG(9, "m")
200.7861476
```
