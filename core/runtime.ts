// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import {
  SET_TYPES,
  isSetType,
  type Argument,
  type CellValue,
  type Converted,
  type FunctionDef,
  type Param,
  type Range,
  type Result,
  type SetType,
  type Value,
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

// What a function returns when a required argument is a blank cell: the
// spreadsheet equivalent of NULL in, NULL out.
const BLANK = '';

/**
 * An argument on its way to an implementation: a single value that is
 * still to be converted, or a set that already is.
 */
type Pending = CellValue | string[] | number[] | undefined;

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
 * h3-js outside of tests.
 *
 * The last parameter of a function can be `repeating`, if its type is a set.
 * The set is then every argument from that place on, each a value or a range.
 */
export function createRuntime<H>(
  h3: H,
  functions: readonly FunctionDef<H>[],
  options: Options = {},
): Runtime {
  const prefix = options.prefix ?? 'H3_';
  const limits: Limits = { ...DEFAULT_LIMITS, ...options.limits };
  const byName = new Map(functions.map((def) => [def.name, def]));

  /**
   * Converts the arguments for one call of the implementation. Returns null
   * if a required argument is blank, in which case the result is blank.
   */
  function convertValues(
    def: FunctionDef<H>,
    values: readonly Pending[],
  ): Converted[] | null {
    const converted: Converted[] = [];
    let blank = false;
    def.params.forEach((param, i) => {
      const value = values[i];
      if (isSetType(param.type)) {
        if (!Array.isArray(value)) {
          throw new TypeError(`${param.name} was not converted to a set`);
        }
        // A set with nothing in it is a blank, as a blank cell is.
        blank ||= !param.optional && value.length === 0;
        converted.push(value);
      } else if (Array.isArray(value)) {
        throw new TypeError(`${param.name} is not a set`);
      } else if (value === undefined || isBlank(value)) {
        if (!param.optional) {
          if (value === undefined) {
            throw new H3FunctionError(`${param.name} is required`);
          }
          blank = true;
        }
        converted.push(undefined);
      } else {
        converted.push(convert(param, param.type, value));
      }
    });
    return blank ? null : converted;
  }

  function checkText(value: Value): Value {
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
        `the result is ${count} rows, more than the limit of ${limits.maxRows}`,
      );
    }
  }

  /** Runs a function once and shapes its result for the sheet. */
  function runOnce(def: FunctionDef<H>, values: readonly Pending[]): Result {
    const converted = convertValues(def, values);
    if (converted === null) {
      return BLANK;
    }
    if (def.size) {
      // Checked before the work is done, where the size is known up front.
      checkRows(def.size(h3, ...converted));
    }
    const result = def.impl(h3, ...converted);
    if (!Array.isArray(result)) {
      return checkText(result);
    }
    checkRows(result.length);
    if (result.length === 0) {
      return BLANK;
    }
    // A column is an array of values, and a table is an array of rows.
    return result.map((row) => (Array.isArray(row) ? row : [row]));
  }

  /**
   * Runs a function that returns one value. Given ranges, it returns a range
   * of the same size, with one result for each cell.
   */
  function runForEachCell(
    def: FunctionDef<H>,
    args: readonly Argument[],
  ): Result {
    const values = args.map(unwrap);
    const ranges = values.filter(isRange);
    const first = ranges[0];
    if (first === undefined) {
      // Without a range, each argument is a single value.
      return runOnce(
        def,
        values.map((value) => (isRange(value) ? undefined : value)),
      );
    }
    const rows = first.length;
    const columns = first[0]?.length ?? 0;
    for (const range of ranges) {
      if (range.length !== rows || range[0]?.length !== columns) {
        throw new H3FunctionError('ranges must be the same size');
      }
    }
    checkRows(rows);
    const results: Value[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: Value[] = [];
      for (let c = 0; c < columns; c++) {
        const cellValues = values.map((value) =>
          isRange(value) ? value[r]?.[c] : value,
        );
        try {
          const result = runOnce(def, cellValues);
          if (Array.isArray(result)) {
            throw new TypeError('the result is not one value');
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

  /** The values of a set, from the arguments that were given for it. */
  function convertSet(
    param: Param,
    type: SetType,
    given: readonly Argument[],
  ): string[] | number[] {
    const values: Value[] = [];
    for (const each of given) {
      for (const value of isRange(each) ? each.flat() : [each]) {
        if (value !== undefined && !isBlank(value)) {
          values.push(value);
        }
      }
    }
    // Written out for each type of set, so that the result is an array of
    // one type and not an array of either.
    switch (type) {
      case 'indexes':
        return values.map((value) => convert(param, SET_TYPES.indexes, value));
      case 'ints':
        return values.map((value) => convert(param, SET_TYPES.ints, value));
    }
  }

  /**
   * Runs a function that returns several rows, or that takes a set of
   * values. Its other arguments must each be a single value.
   */
  function runWithSets(def: FunctionDef<H>, args: readonly Argument[]): Result {
    const values = def.params.map((param, i): Pending => {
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
      return value;
    });
    return runOnce(def, values);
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
    const usesSets =
      def.returns.shape !== 'value' ||
      def.params.some((param) => isSetType(param.type));
    return usesSets ? runWithSets(def, args) : runForEachCell(def, args);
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
