// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Types for the function table and for the values passed between a
// spreadsheet and the functions.

import type * as h3js from 'h3-js';

/** The h3-js library. */
export type H3 = typeof h3js;

/** The value of a cell that is not blank. */
export type Value = string | number | boolean;

/** The value of a cell, from the spreadsheet. A blank cell is '' or null. */
export type CellValue = Value | null;

/** A range: an array of rows, each an array of cells. */
export type Range = readonly (readonly CellValue[])[];

/** A formula argument. An omitted argument is undefined. */
export type Argument = CellValue | Range | undefined;

/** A formula result: one value, or rows of values. */
export type Result = Value | Value[][];

/**
 * The parameter types, each with the type the implementation receives:
 *
 * - `cell`, `edge`, `vertex`: a valid H3 cell, directed edge or vertex, as
 *   hexadecimal text
 * - `res`: a resolution, a whole number from 0 to 15
 * - `int`: a whole number that fits in 32 bits
 * - `whole`: a whole number of any size
 * - `number`: a number
 * - `text`: text
 * - `any`: any value, passed through unchecked
 * - `cells`: a set of cells, given as a range or as one cell
 * - `ints`: a set of whole numbers, given as a range or as one number
 */
export interface ParamTypes {
  cell: string;
  edge: string;
  vertex: string;
  res: number;
  int: number;
  whole: number;
  number: number;
  text: string;
  any: Value;
  cells: string[];
  ints: number[];
}

export type ParamType = keyof ParamTypes;

/** The set types, each with the type of its values. */
export const SET_TYPES = { cells: 'cell', ints: 'int' } as const;

export type SetType = keyof typeof SET_TYPES;
export type ValueType = Exclude<ParamType, SetType>;

/** The kinds of H3 index a parameter can take. */
export type IndexType = 'cell' | 'edge' | 'vertex';

/** Whether text is a valid H3 index of each kind. */
export type IndexChecks = Record<IndexType, (text: string) => boolean>;

export function isSetType(type: ParamType): type is SetType {
  return type in SET_TYPES;
}

export interface Param<T extends ParamType = ParamType> {
  readonly name: string;
  readonly type: T;
  /** Help text shown by the spreadsheet. */
  readonly description: string;
  /**
   * For an optional argument that is omitted or blank, the implementation
   * gets `undefined`, or `[]` for a set.
   */
  readonly optional?: boolean;
  /**
   * Only for the last parameter, and only for a set type. The set is then
   * every remaining argument, each a value or a range.
   */
  readonly repeating?: boolean;
}

/**
 * The result shapes, each with the type the implementation returns:
 *
 * - `value`: one value. If an argument is a range, the function returns one
 *   result for each cell of the range.
 * - `column`: an array of values, one per row.
 * - `table`: an array of rows.
 */
export interface Shapes {
  value: Value;
  column: Value[];
  table: Value[][];
}

export type Shape = keyof Shapes;

export interface Returns<S extends Shape = Shape> {
  readonly shape: S;
  /** Help text shown by the spreadsheet. */
  readonly description: string;
}

/** The type of the argument an implementation receives for a parameter. */
export type ArgOf<P extends Param> = P['type'] extends SetType
  ? ParamTypes[P['type']]
  : P extends { readonly optional: true }
    ? ParamTypes[P['type']] | undefined
    : ParamTypes[P['type']];

/** The types of the arguments an implementation receives, in order. */
export type ArgsOf<P extends readonly Param[]> = {
  -readonly [K in keyof P]: ArgOf<P[K]>;
};

/** A checked and converted argument. */
export type Converted = ParamTypes[ParamType] | undefined;

/**
 * A spreadsheet function: its implementation and what the spreadsheet
 * shows for it. `H` is the library the implementation calls.
 */
export interface FunctionDef<H = H3> {
  /**
   * The formula name without its prefix, such as `LATLNG_TO_CELL`. It is
   * `H3_LATLNG_TO_CELL` in Google Sheets and `H3GEO.LATLNG_TO_CELL` in Excel.
   */
  readonly name: string;
  /**
   * The section of the H3 API it belongs to, which is also the name of its
   * page in docs/api.
   */
  readonly group: string;
  /** Help text shown by the spreadsheet. */
  readonly description: string;
  readonly params: readonly Param[];
  readonly returns: Returns;
  /**
   * Called with the library and the converted arguments.
   *
   * The runtime converts each argument to the type of its parameter (see
   * `Definition`). A table holds functions of every signature, so the
   * arguments are typed loosely here. `impl` and `size` are methods
   * because TypeScript checks method parameters bivariantly, so a function
   * with narrower parameters can be assigned.
   */
  impl(h3: H, ...args: Converted[]): Shapes[Shape];
  /**
   * Returns the number of rows the result will have. It is called before
   * `impl` with the same arguments, so that a result that is too large is
   * refused before it is computed.
   */
  size?(h3: H, ...args: Converted[]): number;
  /**
   * Returns an estimate of the number of rows the result will have, where
   * `size` cannot be known. A result estimated at well over the limit is
   * refused before it is computed.
   */
  estimate?(h3: H, ...args: Converted[]): number;
}

/**
 * A function definition as written with `define`. The types of the
 * implementation's arguments and result come from `params` and
 * `returns.shape`.
 */
export interface Definition<H, P extends readonly Param[], S extends Shape> {
  readonly name: string;
  readonly group: string;
  readonly description: string;
  readonly params: P;
  readonly returns: Returns<S>;
  readonly impl: (h3: H, ...args: ArgsOf<P>) => Shapes[S];
  readonly size?: (h3: H, ...args: ArgsOf<P>) => number;
  readonly estimate?: (h3: H, ...args: ArgsOf<P>) => number;
}

/** Creates `define` for functions that call the library `H`. */
export function definer<H>() {
  return function define<const P extends readonly Param[], S extends Shape>(
    definition: Definition<H, P, S>,
  ): FunctionDef<H> {
    return definition;
  };
}

/** Defines a function that calls h3-js. */
export const define = definer<H3>();

/** Declares a parameter that several functions share. */
export function param<const P extends Param>(parameter: P): P {
  return parameter;
}

/** Declares a result that several functions share. */
export function returns<S extends Shape>(shape: S, description: string) {
  return { shape, description } as const satisfies Returns<S>;
}
