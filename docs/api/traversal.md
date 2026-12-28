# Traversal functions

These functions find the cells near a cell, and how far apart cells are. They follow the [H3 grid traversal functions](https://h3geo.org/docs/api/traversal).

Distances are counted in cells. All cells passed to a function must be at the same resolution.

Some of these functions fail with "The operation failed but a more specific error is not available". H3 reports this when two cells are too far apart or on opposite sides of a pentagon.

## H3_GRID_DISTANCE

```
H3_GRID_DISTANCE(origin, destination)
```

The distance between two cells, in cells.

- `origin`, `destination`: two cells at the same resolution.
- Returns the number of cells from one to the other: 0 for the same cell, 1 for neighbors.
- Fails if the cells are at different resolutions, or are too far apart.
- H3 function: [gridDistance](https://h3geo.org/docs/api/traversal#griddistance)

```formula
=H3_GRID_DISTANCE("8928308280fffff", "89283082847ffff")
2
```

## H3_ARE_NEIGHBOR_CELLS

```
H3_ARE_NEIGHBOR_CELLS(origin, destination)
```

Whether two cells share an edge.

- `origin`, `destination`: two cells at the same resolution.
- Returns `TRUE` or `FALSE`. A cell is not its own neighbor.
- Fails if the cells are at different resolutions.
- H3 function: [areNeighborCells](https://h3geo.org/docs/api/uniedge#areneighborcells)

```formula
=H3_ARE_NEIGHBOR_CELLS("8928308280fffff", "8928308280bffff")
TRUE
```

## H3_GRID_DISK

```
H3_GRID_DISK(origin, k)
```

The cells within `k` cells of an origin cell, one per row.

- `origin`: the cell at the center. It must be a single value, not a range.
- `k`: the distance in cells, 0 or more.
- Returns a row for each cell, in no particular order. A disk has `3k(k+1)+1` cells, unless it reaches a pentagon.
- Fails if `k` is negative, or if the disk would have more than 100,000 cells (a `k` of 183 or more).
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

## H3_GRID_DISK_DISTANCES

```
H3_GRID_DISK_DISTANCES(origin, k)
```

The cells within `k` cells of an origin cell, each with its distance from the origin.

- `origin`: the cell at the center. It must be a single value, not a range.
- `k`: the distance in cells, 0 or more.
- Returns a row for each cell, in two columns: the cell, then its distance. The rows are in order of distance.
- Fails if `k` is negative, or if the disk would have more than 100,000 cells.
- H3 function: [gridDiskDistances](https://h3geo.org/docs/api/traversal#griddiskdistances)

```formula
=H3_GRID_DISK_DISTANCES("8928308280fffff", 1)
8928308280fffff | 0
8928308280bffff | 1
89283082873ffff | 1
89283082877ffff | 1
8928308283bffff | 1
89283082807ffff | 1
89283082803ffff | 1
```

## H3_GRID_RING

```
H3_GRID_RING(origin, k)
```

The cells exactly `k` cells away from an origin cell, one per row.

- `origin`: the cell at the center. It must be a single value, not a range.
- `k`: the distance in cells, 0 or more.
- Returns a row for each cell, in no particular order. A ring has `6k` cells, unless it reaches a pentagon. If `k` is 0, the result is the origin alone.
- Fails if `k` is negative, or if the ring would have more than 100,000 cells.
- H3 function: [gridRing](https://h3geo.org/docs/api/traversal#gridring)

```formula
=H3_GRID_RING("8928308280fffff", 1)
89283082803ffff
8928308280bffff
89283082873ffff
89283082877ffff
8928308283bffff
89283082807ffff
```

## H3_GRID_PATH_CELLS

```
H3_GRID_PATH_CELLS(origin, destination)
```

The cells on a path from one cell to another, one per row.

- `origin`, `destination`: two cells at the same resolution. Each must be a single value, not a range.
- Returns a row for each cell on the path, starting with the origin and ending with the destination. The number of rows is the grid distance plus one.
- Fails if the cells are at different resolutions, or are too far apart.
- H3 function: [gridPathCells](https://h3geo.org/docs/api/traversal#gridpathcells)

```formula
=H3_GRID_PATH_CELLS("8928308280fffff", "89283082847ffff")
8928308280fffff
8928308280bffff
89283082847ffff
```

## H3_CELL_TO_LOCAL_IJ

```
H3_CELL_TO_LOCAL_IJ(origin, cell)
```

The I and J coordinates of a cell on a two-axis grid laid out around an origin cell, in two columns: I, then J.

The coordinates of the same cell differ from one origin to another, so only coordinates with the same origin can be compared.

- `origin`: the cell the coordinates are relative to.
- `cell`: the cell to find the coordinates of.
- `origin` and `cell` must each be a single value, not a range. For a range, use [H3_CELL_TO_LOCAL_I](#h3_cell_to_local_i) and [H3_CELL_TO_LOCAL_J](#h3_cell_to_local_j).
- Returns two whole numbers.
- Fails if the cells are at different resolutions, or are too far apart.
- H3 function: [cellToLocalIj](https://h3geo.org/docs/api/traversal#celltolocalij)

```formula
=H3_CELL_TO_LOCAL_IJ("8928308280fffff", "8928308280bffff")
1120 | 617
```

## H3_CELL_TO_LOCAL_I

```
H3_CELL_TO_LOCAL_I(origin, cell)
```

The I coordinate of a cell relative to an origin cell. See [H3_CELL_TO_LOCAL_IJ](#h3_cell_to_local_ij).

- `origin`: the cell the coordinates are relative to.
- `cell`: the cell to find the coordinate of.
- Returns a whole number.
- H3 function: [cellToLocalIj](https://h3geo.org/docs/api/traversal#celltolocalij)

```formula
=H3_CELL_TO_LOCAL_I("8928308280fffff", "8928308280bffff")
1120
```

## H3_CELL_TO_LOCAL_J

```
H3_CELL_TO_LOCAL_J(origin, cell)
```

The J coordinate of a cell relative to an origin cell. See [H3_CELL_TO_LOCAL_IJ](#h3_cell_to_local_ij).

- `origin`: the cell the coordinates are relative to.
- `cell`: the cell to find the coordinate of.
- Returns a whole number.
- H3 function: [cellToLocalIj](https://h3geo.org/docs/api/traversal#celltolocalij)

```formula
=H3_CELL_TO_LOCAL_J("8928308280fffff", "8928308280bffff")
617
```

## H3_LOCAL_IJ_TO_CELL

```
H3_LOCAL_IJ_TO_CELL(origin, i, j)
```

The cell at I and J coordinates relative to an origin cell. The inverse of [H3_CELL_TO_LOCAL_IJ](#h3_cell_to_local_ij).

- `origin`: the cell the coordinates are relative to.
- `i`, `j`: the coordinates, as whole numbers.
- Returns the cell, as text.
- Fails if the coordinates are too far from `origin`.
- H3 function: [localIjToCell](https://h3geo.org/docs/api/traversal#localijtocell)

```formula
=H3_LOCAL_IJ_TO_CELL("8928308280fffff", 1120, 617)
8928308280bffff
```
