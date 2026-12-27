# Traversal functions

These functions find the cells near a cell. They follow the [H3 grid traversal functions](https://h3geo.org/docs/api/traversal).

## H3_GRID_DISK

```
H3_GRID_DISK(origin, k)
```

The cells within `k` cells of a cell, in the cells below the formula.

- `origin`: the cell at the center.
- `k`: the distance in cells, 0 or more.
- Returns a row for each cell, in no particular order. A disk has `3k(k+1)+1` cells, unless it reaches a pentagon.
- Fails if `k` is negative, or if the disk would have more than 100,000 cells, which is a `k` of 183 or more.
- H3 function: [gridDisk](https://h3geo.org/docs/api/traversal#griddisk)

```formula
=H3_GRID_DISK("8928308280fffff", 1)
8928308280fffff
8928308280bffff
89283082873ffff
89283082877ffff
8928308283bffff
89283082807ffff
89283082803ffff
```
