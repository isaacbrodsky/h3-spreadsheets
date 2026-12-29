# Arguments and results

All the functions treat their arguments and results in the same way. [LibreOffice Calc differs](libreoffice.md) in some of these.

## Values

- H3 indexes are hexadecimal text, such as `8928308280fffff`, because a spreadsheet number cannot hold a 64-bit index.
- Latitude and longitude are in degrees, both as arguments and as results.
- WKT and GeoJSON put the longitude first. Results round coordinates to 15 significant digits.
- Arguments in square brackets are optional.

## Ranges

- A function that returns one value also accepts ranges in place of single values. It then returns one result for each value in the range, which is much faster than a formula in every row. All ranges in a call must be the same size.
- A function that returns several values, such as `H3_GRID_DISK`, fills the cells below or beside the formula. Its arguments must be single values, not ranges.
- A function that takes a set of cells, such as `H3_COMPACT_CELLS`, takes a range.

## Blanks

- A function returns a blank if any required argument is blank.
- A blank optional argument is the same as one that is left out.
- Blanks in a set of cells are ignored.

## Errors and limits

- A function fails if an index is invalid or is the wrong kind, such as a directed edge where a cell is expected. The error message starts with the name of the function.
- If a function fails for one value in a range, the whole formula fails, and the message names the row.
- A function fails if its result has more than 100,000 rows or is text longer than 32,767 characters.
