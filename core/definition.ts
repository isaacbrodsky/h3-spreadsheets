// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The types of the function table, and of the values that pass between a
// spreadsheet and the functions.

import type * as h3js from 'h3-js';

/** The h3-js library. */
export type H3 = typeof h3js;

/** A value that a cell holds. */
export type Value = string | number | boolean;

/** A cell as a spreadsheet gives it. A blank cell is '' or null. */
export type CellValue = Value | null;

/** A range: an array of rows, each an array of cells. */
export type Range = readonly (readonly CellValue[])[];

/** An argument of a formula. One that is left out is undefined. */
export type Argument = CellValue | Range | undefined;

/** What a formula gives the spreadsheet: one value, or rows of values. */
export type Result = Value | Value[][];

/**
 * The type of a parameter, with what the implementation is given for it:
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

/** The types for a set of values, with the type of each value in the set. */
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
  /** One sentence, shown by the spreadsheet as help. */
  readonly description: string;
  /**
   * The implementation gets `undefined` for an optional parameter that is
   * left out or blank, or an empty set.
   */
  readonly optional?: boolean;
  /**
   * Only for the last parameter, and only for a set: the set is every
   * argument from that place on, each a value or a range.
   */
  readonly repeating?: boolean;
}

/**
 * The shape of a result, with what the implementation returns for it:
 *
 * - `value`: one value. Given ranges as arguments, the function returns one
 *   result for each cell.
 * - `column`: an array of values, which fills the cells below.
 * - `table`: an array of rows, which fills the cells below and across.
 */
export interface Shapes {
  value: Value;
  column: Value[];
  table: Value[][];
}

export type Shape = keyof Shapes;

export interface Returns<S extends Shape = Shape> {
  readonly shape: S;
  /** One sentence, shown by the spreadsheet as help. */
  readonly description: string;
}

/** What an implementation is given for a parameter. */
export type ArgOf<P extends Param> = P['type'] extends SetType
  ? ParamTypes[P['type']]
  : P extends { readonly optional: true }
    ? ParamTypes[P['type']] | undefined
    : ParamTypes[P['type']];

/** What an implementation is given for its parameters, in order. */
export type ArgsOf<P extends readonly Param[]> = {
  -readonly [K in keyof P]: ArgOf<P[K]>;
};

/** An argument after it is checked and converted for its parameter. */
export type Converted = ParamTypes[ParamType] | undefined;

/**
 * A spreadsheet function: what is needed to run it and to describe it to
 * the spreadsheet. `H` is the library its implementation calls.
 */
export interface FunctionDef<H = H3> {
  /**
   * The formula name without its prefix, such as `LATLNG_TO_CELL`. It is
   * `H3_LATLNG_TO_CELL` in Sheets and `H3GEO.LATLNG_TO_CELL` in Excel.
   */
  readonly name: string;
  /** The part of the H3 API it belongs to. */
  readonly group: string;
  /** One sentence, shown by the spreadsheet as help. */
  readonly description: string;
  readonly params: readonly Param[];
  readonly returns: Returns;
  /**
   * Called with the library and the converted arguments.
   *
   * The runtime gives each argument as its parameter's type calls for,
   * which `Definition` describes. A table holds functions of every
   * signature, so here the arguments are of any of those types. This is
   * written as a method, and so is `size`, because TypeScript then takes a
   * function with narrower parameters to be one of these.
   */
  impl(h3: H, ...args: Converted[]): Shapes[Shape];
  /**
   * The number of rows the result will have, called with the same
   * arguments before `impl`, so that a result that is too large is refused
   * before it is computed.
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
 * A function definition as it is written, where the arguments of the
 * implementation and its result have the types that the parameters and
 * the shape of the result call for.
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

/** Makes `define` for the functions of a library. */
export function definer<H>() {
  return function define<const P extends readonly Param[], S extends Shape>(
    definition: Definition<H, P, S>,
  ): FunctionDef<H> {
    return definition;
  };
}

/** Defines a function that calls h3-js. */
export const define = definer<H3>();

/** A parameter that several functions have. */
export function param<const P extends Param>(parameter: P): P {
  return parameter;
}

/** What several functions return. */
export function returns<S extends Shape>(shape: S, description: string) {
  return { shape, description } as const satisfies Returns<S>;
}
