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
   * The maximum number of rows a function may return. A larger result would
   * make the spreadsheet unusable long before it reached the spreadsheet's
   * own limit.
   */
  maxRows: number;
  /** The maximum number of characters in a text result. */
  maxTextLength: number;
}

export interface Options {
  /** The prefix of function names in messages, such as `H3_`. */
  prefix?: string;
  limits?: Partial<Limits>;
}

export interface Runtime {
  /**
   * Runs a function. The arguments are as the spreadsheet passes them: a
   * value for a single cell, an array of rows for a range, and `undefined`
   * for an omitted argument.
   */
  call(name: string, args?: readonly Argument[]): Result;
}

export const DEFAULT_LIMITS: Limits = {
  maxRows: 100000,
  // Excel's limit on the characters in a cell. Google Sheets allows 50,000.
  maxTextLength: 32767,
};

// An estimate can be wrong, so only one this far over the limit is refused.
const ESTIMATE_MARGIN = 1.5;

// Returned when a required argument is blank: the spreadsheet equivalent of
// NULL in, NULL out.
const BLANK = '';

/**
 * Marks a required argument that is blank. A call with one returns a blank
 * result.
 */
const MISSING = Symbol('missing');

/** Defer conversion until we know that no required argument is blank. */
type Prepared = (() => Converted) | typeof MISSING;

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
 * Removes what h3-js adds at the end of its messages: the H3 error code,
 * and sometimes the value that was wrong, as in "(code: 18, value: 16)".
 */
function messageOf(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/ \(code: \d+[^)]*\)$/, '');
}

/**
 * Creates a runtime that runs the functions of a table against a library:
 * h3-js, or a stand-in for it in tests. `checks` says which indexes are
 * valid.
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

  /** Prepares the argument of a parameter that takes one value. */
  function prepareValue(
    param: Param,
    type: ValueType,
    value: CellValue | undefined,
  ): Prepared {
    if (value === undefined || isBlank(value)) {
      if (param.optional) {
        return () => undefined;
      }
      if (value === undefined) {
        throw new H3FunctionError(`${param.name} is required`);
      }
      return MISSING;
    }
    return () => convert(param, type, value, checks);
  }

  /** Collects the arguments of a set parameter. */
  function prepareSet(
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
    // A required set with nothing in it counts as blank, like a blank cell.
    if (values.length === 0 && !param.optional) {
      return MISSING;
    }
    // One case for each set type, so that the result is `string[]` or
    // `number[]` and not an array of either.
    switch (type) {
      case 'cells':
        return () =>
          values.map((value) => convert(param, SET_TYPES.cells, value, checks));
      case 'ints':
        return () =>
          values.map((value) => convert(param, SET_TYPES.ints, value, checks));
    }
  }

  function checkValue(value: Value): Value {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new H3FunctionError('the result is not a number');
    }
    if (typeof value === 'string' && value.length > limits.maxTextLength) {
      throw new H3FunctionError(
        `the result has ${value.length} characters, more than the limit of ${limits.maxTextLength}`,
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
   * Runs a function once and shapes its result for the spreadsheet. The
   * result is blank if a required argument is blank.
   */
  function runOnce(def: FunctionDef<H>, prepared: readonly Prepared[]): Result {
    const conversions = prepared.filter((argument) => argument !== MISSING);
    if (conversions.length !== prepared.length) {
      return BLANK;
    }
    const converted = conversions.map((convertArgument) => convertArgument());
    if (def.size) {
      // When the size is known in advance, a result that is too large is
      // refused before it is computed.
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
   * Runs a function that returns one value. If given ranges, it returns a
   * range of the same size with one result for each cell.
   */
  function runForEachCell(
    def: FunctionDef<H>,
    params: readonly Param<ValueType>[],
    args: readonly Argument[],
  ): Result {
    const values = args.map(unwrap);
    /** The arguments for the cell at row `r`, column `c` of each range. */
    const at = (r: number, c: number): Prepared[] =>
      params.map((param, i) => {
        const value = values[i];
        return prepareValue(
          param,
          param.type,
          isRange(value) ? value[r]?.[c] : value,
        );
      });
    const ranges = values.filter(isRange);
    const first = ranges[0];
    if (first === undefined) {
      // No ranges: each argument is a single value.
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
            throw new H3FunctionError(
              'internal error: the result is not a single value',
            );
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
            return () => [];
          }
          throw new H3FunctionError(`${param.name} is required`);
        }
        // A repeating parameter takes all the remaining arguments.
        const given = param.repeating ? args.slice(i) : [arg];
        return prepareSet(param, param.type, given);
      }
      const value = unwrap(arg);
      if (isRange(value)) {
        throw new H3FunctionError(
          `${param.name} must be a single value, not a range`,
        );
      }
      return prepareValue(param, param.type, value);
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
    // A function that takes only single values and returns one value runs
    // once for each cell of the ranges it is given.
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
