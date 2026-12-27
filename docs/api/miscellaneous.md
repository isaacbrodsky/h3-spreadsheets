# Miscellaneous functions

These functions describe the grid as a whole, and convert angles. They follow the [H3 miscellaneous functions](https://h3geo.org/docs/api/misc).

## H3_GET_NUM_CELLS

```
H3_GET_NUM_CELLS(res)
```

The number of cells at a resolution.

- `res`: the resolution, 0 to 15.
- Returns the number of cells, which is `2 + 120 * 7^res`.
- Fails if `res` is not a whole number from 0 to 15.
- H3 function: [getNumCells](https://h3geo.org/docs/api/misc#getnumcells)

```formula
=H3_GET_NUM_CELLS(9)
4842432842
```

## H3_GET_RES0_CELLS

```
H3_GET_RES0_CELLS()
```

The cells at resolution 0, in the cells below the formula.

- Returns 122 rows.
- H3 function: [getRes0Cells](https://h3geo.org/docs/api/misc#getres0cells)

```formula
=H3_GET_RES0_CELLS()
8001fffffffffff
8003fffffffffff
8005fffffffffff
...
```

## H3_GET_PENTAGONS

```
H3_GET_PENTAGONS(res)
```

The pentagons at a resolution, in the cells below the formula.

- `res`: the resolution, 0 to 15.
- Returns 12 rows.
- Fails if `res` is not a whole number from 0 to 15.
- H3 function: [getPentagons](https://h3geo.org/docs/api/misc#getpentagons)

```formula
=H3_GET_PENTAGONS(0)
8009fffffffffff
801dfffffffffff
8031fffffffffff
804dfffffffffff
8063fffffffffff
8075fffffffffff
807ffffffffffff
8091fffffffffff
80a7fffffffffff
80c3fffffffffff
80d7fffffffffff
80ebfffffffffff
```

## H3_DEGS_TO_RADS

```
H3_DEGS_TO_RADS(degrees)
```

An angle in degrees, converted to radians.

- `degrees`: a number.
- Returns the angle in radians.
- H3 function: [degsToRads](https://h3geo.org/docs/api/misc#degstorads)

```formula
=H3_DEGS_TO_RADS(180)
3.141592653589793
```

## H3_RADS_TO_DEGS

```
H3_RADS_TO_DEGS(radians)
```

An angle in radians, converted to degrees.

- `radians`: a number.
- Returns the angle in degrees.
- H3 function: [radsToDegs](https://h3geo.org/docs/api/misc#radstodegs)

```formula
=H3_RADS_TO_DEGS(3.141592653589793)
180
```

## H3_VERSION

```
H3_VERSION()
```

The version of these spreadsheet functions.

- Returns text, such as `1.2.3`. It is the version of this project, not of the H3 library it is built on.

```formula
=H3_VERSION()
0.1.0
```
