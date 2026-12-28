// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import {
  SET_TYPES,
  isSetType,
  type Argument,
  type CellValue,
  type Converted,
  type FunctionDef,
  type IndexChecks,
  type Param,
  type Range,
  type Result,
  type SetType,
  type Value,
  type ValueType,
} from './definition.ts';
import { H3FunctionError } from './errors.ts';
import { convert, isBlank } from './types.ts';

export interface Limits {
  /**
   * The most rows a function may return. A larger result would make the
   * spreadsheet unusable long before it reached the sheet's own limit.
   */
  maxRows: number;
  /** The most characters a cell can hold. */
  maxTextLength: number;
}

export interface Options {
  /** What comes before the name of a function in a message. */
  prefix?: string;
  limits?: Partial<Limits>;
}

export interface Runtime {
  /**
   * Runs a function. The arguments are as the spreadsheet gives them: a
   * value for a single cell, or an array of rows for a range. An omitted
   * argument is `undefined`.
   */
  call(name: string, args?: readonly Argument[]): Result;
}

export const DEFAULT_LIMITS: Limits = {
  maxRows: 100000,
  // The most characters Excel allows in a cell. Sheets allows 50,000.
  maxTextLength: 32767,
};

// An estimate can be wrong, so only one this far over the limit is refused.
const ESTIMATE_MARGIN = 1.5;

// What a function returns when a required argument is a blank cell: the
// spreadsheet equivalent of NULL in, NULL out.
const BLANK = '';

/**
 * What stands for a required argument that is blank. A call that has one
 * gives a blank result.
 */
const MISSING = Symbol('missing');

/** An argument that is ready for an implementation, or is missing. */
type Prepared = Converted | typeof MISSING;

function takesOneValue(param: Param): param is Param<ValueType> {
  return !isSetType(param.type);
}

function isRange(arg: Argument): arg is Range {
  return Array.isArray(arg);
}

/** A range of one cell is treated as that cell's value. */
function unwrap(arg: Argument): Argument {
  const row = isRange(arg) && arg.length === 1 ? arg[0] : undefined;
  return row && row.length === 1 ? row[0] : arg;
}

/**
 * h3-js ends its messages with the H3 error code, and sometimes the value
 * that was wrong, as in "(code: 18, value: 16)". That is left out.
 */
function messageOf(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/ \(code: \d+[^)]*\)$/, '');
}

/**
 * Runs the functions of a function table against a library, which is
 * h3-js outside of tests. `checks` says which indexes are valid.
 *
 * The last parameter of a function can be `repeating`, if its type is a set.
 * The set is then every argument from that place on, each a value or a range.
 */
export function createRuntime<H>(
  h3: H,
  functions: readonly FunctionDef<H>[],
  checks: IndexChecks,
  options: Options = {},
): Runtime {
  const prefix = options.prefix ?? 'H3_';
  const limits: Limits = { ...DEFAULT_LIMITS, ...options.limits };
  const byName = new Map(functions.map((def) => [def.name, def]));

  /** The value of a parameter that takes one value. */
  function convertValue(
    param: Param,
    type: ValueType,
    value: CellValue | undefined,
  ): Prepared {
    if (value === undefined || isBlank(value)) {
      if (param.optional) {
        return undefined;
      }
      if (value === undefined) {
        throw new H3FunctionError(`${param.name} is required`);
      }
      return MISSING;
    }
    return convert(param, type, value, checks);
  }

  /** The values of a set, from the arguments that were given for it. */
  function convertSet(
    param: Param,
    type: SetType,
    given: readonly Argument[],
  ): Prepared {
    const values: Value[] = [];
    for (const each of given) {
      for (const value of isRange(each) ? each.flat() : [each]) {
        if (value !== undefined && !isBlank(value)) {
          values.push(value);
        }
      }
    }
    // A set with nothing in it is a blank, as a blank cell is.
    if (values.length === 0 && !param.optional) {
      return MISSING;
    }
    // Written out for each type of set, so that the result is an array of
    // one type and not an array of either.
    switch (type) {
      case 'cells':
        return values.map((value) =>
          convert(param, SET_TYPES.cells, value, checks),
        );
      case 'ints':
        return values.map((value) =>
          convert(param, SET_TYPES.ints, value, checks),
        );
    }
  }

  function checkValue(value: Value): Value {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new H3FunctionError('the result is not a number');
    }
    if (typeof value === 'string' && value.length > limits.maxTextLength) {
      throw new H3FunctionError(
        `the result is ${value.length} characters, more than a cell can hold (${limits.maxTextLength})`,
      );
    }
    return value;
  }

  function checkRows(count: number): void {
    if (count > limits.maxRows) {
      throw new H3FunctionError(
        `the result has ${count} rows, more than the limit of ${limits.maxRows}`,
      );
    }
  }

  function checkEstimate(count: number): void {
    if (count > limits.maxRows * ESTIMATE_MARGIN) {
      const about = Number(count.toPrecision(2));
      throw new H3FunctionError(
        `the result has about ${about} rows, more than the limit of ${limits.maxRows}`,
      );
    }
  }

  /**
   * Runs a function once and shapes its result for the sheet. The result
   * is blank if a required argument is.
   */
  function runOnce(def: FunctionDef<H>, prepared: readonly Prepared[]): Result {
    const converted: Converted[] = [];
    for (const argument of prepared) {
      if (argument === MISSING) {
        return BLANK;
      }
      converted.push(argument);
    }
    if (def.size) {
      // Checked before the work is done, where the size is known up front.
      checkRows(def.size(h3, ...converted));
    }
    if (def.estimate) {
      checkEstimate(def.estimate(h3, ...converted));
    }
    const result = def.impl(h3, ...converted);
    if (!Array.isArray(result)) {
      return checkValue(result);
    }
    checkRows(result.length);
    if (result.length === 0) {
      return BLANK;
    }
    // A column is an array of values, and a table is an array of rows.
    return result.map((row) =>
      Array.isArray(row) ? row.map(checkValue) : [checkValue(row)],
    );
  }

  /**
   * Runs a function that returns one value. Given ranges, it returns a range
   * of the same size, with one result for each cell.
   */
  function runForEachCell(
    def: FunctionDef<H>,
    params: readonly Param<ValueType>[],
    args: readonly Argument[],
  ): Result {
    const values = args.map(unwrap);
    /** The arguments for one cell: the cell of each range at that place. */
    const at = (r: number, c: number): Prepared[] =>
      params.map((param, i) => {
        const value = values[i];
        return convertValue(
          param,
          param.type,
          isRange(value) ? value[r]?.[c] : value,
        );
      });
    const ranges = values.filter(isRange);
    const first = ranges[0];
    if (first === undefined) {
      // Without a range, each argument is a single value.
      return runOnce(def, at(0, 0));
    }
    const rows = first.length;
    checkRows(rows);
    const columns = first.reduce((most, row) => Math.max(most, row.length), 0);
    for (const range of ranges) {
      if (
        range.length !== rows ||
        range.some((row) => row.length !== columns)
      ) {
        throw new H3FunctionError('ranges must be the same size');
      }
    }
    const results: Value[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: Value[] = [];
      for (let c = 0; c < columns; c++) {
        try {
          const result = runOnce(def, at(r, c));
          if (Array.isArray(result)) {
            throw new H3FunctionError('the result is not one value');
          }
          row.push(result);
        } catch (error) {
          const where =
            columns > 1 ? `row ${r + 1}, column ${c + 1}` : `row ${r + 1}`;
          throw new H3FunctionError(`${where}: ${messageOf(error)}`);
        }
      }
      results.push(row);
    }
    return results;
  }

  /**
   * Runs a function that returns several rows, or that takes a set of
   * values. Its other arguments must each be a single value.
   */
  function runWithSets(def: FunctionDef<H>, args: readonly Argument[]): Result {
    const prepared = def.params.map((param, i): Prepared => {
      const arg = args[i];
      if (isSetType(param.type)) {
        if (arg === undefined) {
          if (param.optional) {
            return [];
          }
          throw new H3FunctionError(`${param.name} is required`);
        }
        // A repeating parameter takes each of the arguments from its place
        // on, as the arguments of SUM are taken.
        const given = param.repeating ? args.slice(i) : [arg];
        return convertSet(param, param.type, given);
      }
      const value = unwrap(arg);
      if (isRange(value)) {
        throw new H3FunctionError(
          `${param.name} must be a single value, not a range`,
        );
      }
      return convertValue(param, param.type, value);
    });
    return runOnce(def, prepared);
  }

  function run(def: FunctionDef<H>, args: readonly Argument[]): Result {
    const last = def.params[def.params.length - 1];
    if (args.length > def.params.length && !last?.repeating) {
      const most = def.params.length;
      throw new H3FunctionError(
        most === 0
          ? `takes no arguments, but was given ${args.length}`
          : `takes at most ${most} argument${most === 1 ? '' : 's'}, but was given ${args.length}`,
      );
    }
    // A function that returns one value, from parameters that each take
    // one value, runs for each cell of the ranges it is given.
    const params = def.params.filter(takesOneValue);
    return def.returns.shape === 'value' && params.length === def.params.length
      ? runForEachCell(def, params, args)
      : runWithSets(def, args);
  }

  function call(name: string, args: readonly Argument[] = []): Result {
    const def = byName.get(name);
    if (!def) {
      throw new H3FunctionError(`${prefix}${name}: no such function`);
    }
    try {
      return run(def, args);
    } catch (error) {
      throw new H3FunctionError(`${prefix}${name}: ${messageOf(error)}`);
    }
  }

  return { call };
}
