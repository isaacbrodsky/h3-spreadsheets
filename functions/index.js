// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

/**
 * The function table: every spreadsheet function, with what is needed to run
 * it and to describe it to the spreadsheet.
 *
 * A function definition has:
 *
 * - `name`: the formula name without its prefix, such as `LATLNG_TO_CELL`.
 *   It is `H3_LATLNG_TO_CELL` in Sheets and `H3.LATLNG_TO_CELL` in Excel.
 * - `group`: the part of the H3 API it belongs to.
 * - `description`: one sentence, shown by the spreadsheet as help.
 * - `params`: the parameters in order. Each has a `name`, a `description`
 *   and a `type`:
 *     - `index`: an H3 index as hexadecimal text
 *     - `res`: a resolution, a whole number from 0 to 15
 *     - `int`: a whole number
 *     - `number`: a number
 *     - `text`: text
 *     - `any`: any value, passed through unchecked
 *     - `indexes`: a set of indexes, given as a range or as one index
 *     - `ints`: a set of whole numbers, given as a range or as one number
 *   and may be `optional`, in which case the implementation gets `undefined`
 *   for it when it is left out or blank, or an empty set.
 * - `returns`: a `description` and a `shape`:
 *     - `value`: one value. Given ranges as arguments, the function returns
 *       one result for each cell.
 *     - `column`: an array of values, which fills the cells below.
 *     - `table`: an array of rows, which fills the cells below and across.
 * - `impl`: the implementation, called with h3-js and the converted
 *   arguments.
 * - `size` (optional): the number of rows the result will have, called
 *   with the same arguments before `impl`, so that a result that is too
 *   large is refused before it is computed.
 */
import { directedEdges } from './directedEdges.js';
import { hierarchy } from './hierarchy.js';
import { indexing } from './indexing.js';
import { inspection } from './inspection.js';
import { measurement } from './measurement.js';
import { miscellaneous } from './miscellaneous.js';
import { regions } from './regions.js';
import { traversal } from './traversal.js';
import { vertexes } from './vertexes.js';

export const functions = [
  ...indexing,
  ...inspection,
  ...hierarchy,
  ...traversal,
  ...directedEdges,
  ...vertexes,
  ...measurement,
  ...regions,
  ...miscellaneous,
];
