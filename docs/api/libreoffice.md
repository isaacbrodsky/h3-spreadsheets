# LibreOffice

The functions in LibreOffice Calc differ from those in the other spreadsheets, as described in [Arguments and results](arguments-and-results.md), in some ways:

- A formula that returns several values shows only the first. To see them all, select enough cells and enter it as an array formula, with Ctrl+Shift+Enter (Cmd+Shift+Enter on a Mac). For example, `=H3_GRID_DISK(A1; 1)` needs 7 cells in a column. To put the values in one cell, use `=TEXTJOIN(", "; 1; H3_GRID_DISK(A1; 1))`.
- Every error is `#VALUE!`, with no message.
- `TRUE` and `FALSE` results are 1 and 0. They work as conditions, as in `=IF(H3_IS_VALID_CELL(A1); ...)`.
- A reference to one blank cell counts as 0 where a number is expected, so `H3_LATLNG_TO_CELL(A1; B1; 9)` gives the cell at 0, 0 if `A1` and `B1` are blank. To get a blank, write each reference as a range: `H3_LATLNG_TO_CELL(A1:A1; B1:B1; 9)`. A blank in a range, or in place of an H3 index, gives a blank. `H3_IS_VALID_CELL` and the similar functions give 0 for a blank cell.
