# Hierarchy functions

These functions move between the resolutions of the grid. They follow the [H3 hierarchical grid functions](https://h3geo.org/docs/api/hierarchy).

## H3_CELL_TO_PARENT

```
H3_CELL_TO_PARENT(cell, [res])
```

The ancestor of a cell at a coarser resolution.

- `cell`: a cell.
- `res`: the resolution of the ancestor. Without it, one resolution coarser than the cell.
- Returns the ancestor cell, as text.
- Fails if `res` is finer than the resolution of the cell, or if there is no `res` and the cell is at resolution 0.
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

The descendant at the center of a cell, at a finer resolution.

- `cell`: a cell.
- `res`: the resolution of the descendant. Without it, one resolution finer than the cell.
- Returns the descendant cell, as text.
- Fails if `res` is coarser than the resolution of the cell, or if there is no `res` and the cell is at resolution 15.
- H3 function: [cellToCenterChild](https://h3geo.org/docs/api/hierarchy#celltocenterchild)

```formula
=H3_CELL_TO_CENTER_CHILD("8928308280fffff", 12)
8c28308280c01ff
```

## H3_CELL_TO_CHILDREN_SIZE

```
H3_CELL_TO_CHILDREN_SIZE(cell, [res])
```

How many descendants a cell has at a finer resolution.

- `cell`: a cell.
- `res`: the resolution of the descendants. Without it, one resolution finer than the cell.
- Returns the number of descendants. A hexagon has 7 for each resolution finer, and a pentagon has fewer.
- Fails if `res` is coarser than the resolution of the cell.
- H3 function: [cellToChildrenSize](https://h3geo.org/docs/api/hierarchy#celltochildrensize)

```formula
=H3_CELL_TO_CHILDREN_SIZE("8928308280fffff", 12)
343
```

## H3_CELL_TO_CHILD_POS

```
H3_CELL_TO_CHILD_POS(child, parent_res)
```

The position of a cell among the descendants of its ancestor at a coarser resolution, in the order that [H3_CELL_TO_CHILDREN](#h3_cell_to_children) gives them.

- `child`: a cell.
- `parent_res`: the resolution of the ancestor.
- Returns the position, from 0.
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

The descendant of a cell at a position, the reverse of [H3_CELL_TO_CHILD_POS](#h3_cell_to_child_pos).

- `pos`: the position, from 0.
- `parent`: a cell.
- `child_res`: the resolution of the descendant.
- Returns the descendant cell, as text.
- Fails if `pos` is not less than the number of descendants at `child_res`.
- H3 function: [childPosToCell](https://h3geo.org/docs/api/hierarchy#childpostocell)

```formula
=H3_CHILD_POS_TO_CELL(3, "872830828ffffff", 9)
8928308280fffff
```

## H3_CELL_TO_CHILDREN

```
H3_CELL_TO_CHILDREN(cell, [res])
```

The descendants of a cell at a finer resolution, in the cells below the formula.

- `cell`: a cell. It must be a single cell, not a range.
- `res`: the resolution of the descendants. Without it, one resolution finer than the cell.
- Returns a row for each descendant.
- Fails if `res` is coarser than the resolution of the cell, or if there would be more than 100,000 descendants.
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

The smallest set of cells that covers the same area as a set of cells: wherever all the children of a cell are in the set, they are replaced by that cell.

- `cells`: a range of cells, all at one resolution. Blank cells in the range are left out.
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

The cells at one resolution that a set of cells covers, the reverse of [H3_COMPACT_CELLS](#h3_compact_cells).

- `cells`: a range of cells, which can be at different resolutions. Blank cells in the range are left out.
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
