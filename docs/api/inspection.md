# Inspection functions

These functions give the parts of a cell and check whether a value is valid. They follow the [H3 inspection functions](https://h3geo.org/docs/api/inspect).

H3's `stringToH3` and `h3ToString` have no function here, as an index is always text in a spreadsheet.

## H3_GET_RESOLUTION

```
H3_GET_RESOLUTION(cell)
```

The resolution of a cell.

- `cell`: a cell.
- Returns the resolution, 0 to 15.
- Fails if `cell` is not a valid cell.
- H3 function: [getResolution](https://h3geo.org/docs/api/inspect#getresolution)

```formula
=H3_GET_RESOLUTION("8928308280fffff")
9
```

## H3_GET_BASE_CELL_NUMBER

```
H3_GET_BASE_CELL_NUMBER(cell)
```

The number of the resolution 0 cell that a cell is in.

- `cell`: a cell.
- Returns the base cell number, 0 to 121.
- `cell` is not checked to be valid. One that is not gives a meaningless result.
- H3 function: [getBaseCellNumber](https://h3geo.org/docs/api/inspect#getbasecellnumber)

```formula
=H3_GET_BASE_CELL_NUMBER("8928308280fffff")
20
```

## H3_GET_INDEX_DIGIT

```
H3_GET_INDEX_DIGIT(cell, res)
```

The digit of a cell at a resolution: which of its parent's children the cell's ancestor at that resolution is.

- `cell`: a cell.
- `res`: the resolution of the digit, 1 to 15.
- Returns the digit, 0 to 6. It is 7 for a resolution finer than the cell's own.
- Fails if `res` is not a whole number from 1 to 15.
- H3 function: [getIndexDigit](https://h3geo.org/docs/api/inspect#getindexdigit)

```formula
=H3_GET_INDEX_DIGIT("8928308280fffff", 2)
6
```

## H3_CONSTRUCT_CELL

```
H3_CONSTRUCT_CELL(base_cell, [digit, ...])
```

The cell with a base cell number and digits. The resolution of the cell is the number of digits.

- `base_cell`: the base cell number, 0 to 121.
- `digit`: the digit for each resolution, starting from resolution 1. As for `SUM`, there can be any number of these, and each can be a value or a range. A range is read row by row, and blank cells are left out. Without any, the result is the resolution 0 cell.
- Returns the cell, as text.
- Fails if the base cell number or a digit is out of range, if there are more than 15 digits, or if the digits lead to a child that a pentagon does not have.
- H3 function: [constructCell](https://h3geo.org/docs/api/inspect#constructcell)

```formula
=H3_CONSTRUCT_CELL(20, 0, 6, 0)
832830fffffffff
```

The digits can also be in a range, such as `B1:D1`. A range is written here as an array:

```formula
=H3_CONSTRUCT_CELL(20, {0, 6, 0})
832830fffffffff
```

```formula
=H3_CONSTRUCT_CELL(4)
8009fffffffffff
```

## H3_IS_VALID_CELL

```
H3_IS_VALID_CELL(value)
```

Whether a value is a valid cell.

- `value`: any value.
- Returns `TRUE` or `FALSE`. A value that is not text is not a valid cell.
- H3 function: [isValidCell](https://h3geo.org/docs/api/inspect#isvalidcell)

```formula
=H3_IS_VALID_CELL("8928308280fffff")
TRUE
```

```formula
=H3_IS_VALID_CELL("not a cell")
FALSE
```

## H3_IS_VALID_INDEX

```
H3_IS_VALID_INDEX(value)
```

Whether a value is a valid cell, directed edge or vertex.

- `value`: any value.
- Returns `TRUE` or `FALSE`. A value that is not text is not a valid index.
- H3 function: [isValidIndex](https://h3geo.org/docs/api/inspect#isvalidindex)

```formula
=H3_IS_VALID_INDEX("16928308280fffff")
TRUE
```

## H3_IS_RES_CLASS_III

```
H3_IS_RES_CLASS_III(cell)
```

Whether the resolution of a cell has Class III orientation, which the odd resolutions have.

- `cell`: a cell.
- Returns `TRUE` or `FALSE`.
- H3 function: [isResClassIII](https://h3geo.org/docs/api/inspect#isresclassiii)

```formula
=H3_IS_RES_CLASS_III("8928308280fffff")
TRUE
```

## H3_IS_PENTAGON

```
H3_IS_PENTAGON(cell)
```

Whether a cell is one of the twelve pentagons at its resolution.

- `cell`: a cell.
- Returns `TRUE` or `FALSE`.
- H3 function: [isPentagon](https://h3geo.org/docs/api/inspect#ispentagon)

```formula
=H3_IS_PENTAGON("8009fffffffffff")
TRUE
```

## H3_GET_ICOSAHEDRON_FACES

```
H3_GET_ICOSAHEDRON_FACES(cell)
```

The faces of the icosahedron that a cell intersects, in the cells below the formula.

- `cell`: a cell. It must be a single cell, not a range.
- Returns a row for each face, 0 to 19, in no particular order.
- Fails if `cell` is not a valid cell.
- H3 function: [getIcosahedronFaces](https://h3geo.org/docs/api/inspect#geticosahedronfaces)

```formula
=H3_GET_ICOSAHEDRON_FACES("8928308280fffff")
7
```
