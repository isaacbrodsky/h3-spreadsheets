# Hierarchy functions

These functions find the parents and children of cells at other resolutions. They follow the [H3 hierarchical grid functions](https://h3geo.org/docs/api/hierarchy).

## H3_CELL_TO_PARENT

```
H3_CELL_TO_PARENT(cell, [res])
```

The parent of a cell at a coarser resolution.

- `cell`: a cell.
- `res`: the resolution of the parent. Defaults to one resolution coarser than the cell.
- Returns the parent cell, as text.
- Fails if `res` is finer than the resolution of the cell, or if `res` is omitted and the cell is at resolution 0.
- H3 function: [cellToParent](https://h3geo.org/docs/api/hierarchy#celltoparent)

```formula
=H3_CELL_TO_PARENT("8928308280fffff", 3)
832830fffffffff
```

```formula
=H3_CELL_TO_PARENT("8928308280fffff")
8828308281fffff
```

## H3_CELL_TO_CENTER_CHILD

```
H3_CELL_TO_CENTER_CHILD(cell, [res])
```

The center child of a cell at a finer resolution.

- `cell`: a cell.
- `res`: the resolution of the child. Defaults to one resolution finer than the cell.
- Returns the child cell, as text.
- Fails if `res` is coarser than the resolution of the cell, or if `res` is omitted and the cell is at resolution 15.
- H3 function: [cellToCenterChild](https://h3geo.org/docs/api/hierarchy#celltocenterchild)

```formula
=H3_CELL_TO_CENTER_CHILD("8928308280fffff", 12)
8c28308280c01ff
```

## H3_CELL_TO_CHILDREN_SIZE

```
H3_CELL_TO_CHILDREN_SIZE(cell, [res])
```

The number of children of a cell at a finer resolution.

- `cell`: a cell.
- `res`: the resolution of the children. Defaults to one resolution finer than the cell.
- Returns the number of children. A hexagon has 7 times as many for each finer resolution, and a pentagon has fewer.
- Fails if `res` is coarser than the resolution of the cell, or if `res` is omitted and the cell is at resolution 15.
- H3 function: [cellToChildrenSize](https://h3geo.org/docs/api/hierarchy#celltochildrensize)

```formula
=H3_CELL_TO_CHILDREN_SIZE("8928308280fffff", 12)
343
```

## H3_CELL_TO_CHILD_POS

```
H3_CELL_TO_CHILD_POS(child, parent_res)
```

The position of a cell among the children of its parent at a coarser resolution, in the order of [H3_CELL_TO_CHILDREN](#h3_cell_to_children).

- `child`: the cell to find the position of.
- `parent_res`: the resolution of the parent.
- Returns the position, starting at 0.
- Fails if `parent_res` is finer than the resolution of the cell.
- H3 function: [cellToChildPos](https://h3geo.org/docs/api/hierarchy#celltochildpos)

```formula
=H3_CELL_TO_CHILD_POS("8928308280fffff", 7)
3
```

## H3_CHILD_POS_TO_CELL

```
H3_CHILD_POS_TO_CELL(pos, parent, child_res)
```

The child of a cell at a position. The inverse of [H3_CELL_TO_CHILD_POS](#h3_cell_to_child_pos).

- `pos`: the position, starting at 0.
- `parent`: the cell to find the child of.
- `child_res`: the resolution of the child.
- Returns the child cell, as text.
- Fails if `pos` is negative, or is at least the number of children at `child_res`.
- H3 function: [childPosToCell](https://h3geo.org/docs/api/hierarchy#childpostocell)

```formula
=H3_CHILD_POS_TO_CELL(3, "872830828ffffff", 9)
8928308280fffff
```

## H3_CELL_TO_CHILDREN

```
H3_CELL_TO_CHILDREN(cell, [res])
```

The children of a cell at a finer resolution, one per row.

- `cell`: a cell. It must be a single value, not a range.
- `res`: the resolution of the children. Defaults to one resolution finer than the cell.
- Returns a row for each child.
- Fails if `res` is coarser than the resolution of the cell, or if there would be more than 100,000 children.
- H3 function: [cellToChildren](https://h3geo.org/docs/api/hierarchy#celltochildren)

```formula
=H3_CELL_TO_CHILDREN("8928308280fffff")
8a28308280c7fff
8a28308280cffff
8a28308280d7fff
8a28308280dffff
8a28308280e7fff
8a28308280effff
8a28308280f7fff
```

## H3_COMPACT_CELLS

```
H3_COMPACT_CELLS(cells)
```

The smallest set of cells that covers the same area as the given cells. Wherever all the children of a cell are given, that cell replaces them.

- `cells`: a range of cells, all at the same resolution. Blanks and duplicate cells are ignored.
- Returns a row for each cell of the compacted set, in no particular order.
- H3 function: [compactCells](https://h3geo.org/docs/api/hierarchy#compactcells)

```formula
=H3_COMPACT_CELLS(H3_CELL_TO_CHILDREN("8928308280fffff"))
8928308280fffff
```

## H3_UNCOMPACT_CELLS

```
H3_UNCOMPACT_CELLS(cells, res)
```

The cells at a given resolution that a set of cells covers. The inverse of [H3_COMPACT_CELLS](#h3_compact_cells).

- `cells`: a range of cells, which can be at different resolutions. Blanks in the range are ignored.
- `res`: the resolution of the result.
- Returns a row for each cell at `res`, in no particular order.
- Fails if a cell is at a finer resolution than `res`, or if the result would have more than 100,000 cells.
- H3 function: [uncompactCells](https://h3geo.org/docs/api/hierarchy#uncompactcells)

```formula
=H3_UNCOMPACT_CELLS({"8928308280fffff"; "8a283082808ffff"}, 10)
8a28308280c7fff
8a28308280cffff
8a28308280d7fff
8a28308280dffff
8a28308280e7fff
8a28308280effff
8a28308280f7fff
8a283082808ffff
```
