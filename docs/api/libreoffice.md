# LibreOffice

The functions in LibreOffice Calc differ from those in the other spreadsheets in some ways:

- A formula that returns several values shows only the first. To see them all, select enough cells and enter it as an array formula, with Ctrl+Shift+Enter.
- Every error is `#VALUE!`, with no message.
- A reference to one blank cell counts as 0 where a number is expected, so `H3_LATLNG_TO_CELL` of two blank cells is the cell at 0, 0. A blank in a range, or in place of an H3 index, gives a blank.
