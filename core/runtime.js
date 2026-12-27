// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { H3FunctionError } from './errors.js';
import { SET_TYPES, convert, isBlank } from './types.js';

export const DEFAULT_LIMITS = {
  // The most rows a function may return. A larger result would make the
  // spreadsheet unusable long before it reached the sheet's own limit.
  maxRows: 100000,
  // The most characters Excel allows in a cell. Sheets allows 50,000.
  maxTextLength: 32767,
};

// What a function returns when a required argument is a blank cell: the
// spreadsheet equivalent of NULL in, NULL out.
const BLANK = '';

function isRange(arg) {
  return Array.isArray(arg);
}

/** A range of one cell is treated as that cell's value. */
function unwrap(arg) {
  if (isRange(arg) && arg.length === 1 && arg[0].length === 1) {
    return arg[0][0];
  }
  return arg;
}

/**
 * h3-js ends its messages with the H3 error code, and sometimes the value
 * that was wrong, as in "(code: 18, value: 16)". That is left out.
 */
function messageOf(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/ \(code: \d+[^)]*\)$/, '');
}

/**
 * Runs the functions of a function table against h3-js.
 *
 * `call(name, args)` takes the arguments as the spreadsheet gives them: a
 * value for a single cell, or an array of rows for a range. An omitted
 * argument is `undefined`.
 *
 * The last parameter of a function can be `repeating`, if its type is a set.
 * The set is then every argument from that place on, each a value or a range.
 */
export function createRuntime(h3, functions, options = {}) {
  const prefix = options.prefix ?? 'H3_';
  const limits = { ...DEFAULT_LIMITS, ...options.limits };
  const byName = new Map(functions.map((def) => [def.name, def]));

  /**
   * Converts the arguments for one call of the implementation. Returns null
   * if a required argument is blank, in which case the result is blank.
   */
  function convertValues(def, values) {
    const converted = [];
    let blank = false;
    def.params.forEach((param, i) => {
      const value = values[i];
      if (param.type in SET_TYPES) {
        // A set with nothing in it is a blank, as a blank cell is.
        blank ||= !param.optional && value.length === 0;
        converted.push(value);
      } else if (value === undefined || isBlank(value)) {
        if (!param.optional) {
          if (value === undefined) {
            throw new H3FunctionError(`${param.name} is required`);
          }
          blank = true;
        }
        converted.push(undefined);
      } else {
        converted.push(convert(param, value));
      }
    });
    return blank ? null : converted;
  }

  function checkText(value) {
    if (typeof value === 'string' && value.length > limits.maxTextLength) {
      throw new H3FunctionError(
        `the result is ${value.length} characters, more than a cell can hold (${limits.maxTextLength})`,
      );
    }
    return value;
  }

  function checkRows(count) {
    if (count > limits.maxRows) {
      throw new H3FunctionError(
        `the result is ${count} rows, more than the limit of ${limits.maxRows}`,
      );
    }
  }

  /** Runs a function once and shapes its result for the sheet. */
  function runOnce(def, values) {
    const converted = convertValues(def, values);
    if (converted === null) {
      return BLANK;
    }
    if (def.size) {
      // Checked before the work is done, where the size is known up front.
      checkRows(def.size(h3, ...converted));
    }
    const result = def.impl(h3, ...converted);
    switch (def.returns.shape) {
      case 'column':
        checkRows(result.length);
        return result.length ? result.map((value) => [value]) : BLANK;
      case 'table':
        checkRows(result.length);
        return result.length ? result : BLANK;
      default:
        return checkText(result);
    }
  }

  /**
   * Runs a function that returns one value. Given ranges, it returns a range
   * of the same size, with one result for each cell.
   */
  function runForEachCell(def, args) {
    const values = args.map(unwrap);
    const ranges = values.filter(isRange);
    if (ranges.length === 0) {
      return runOnce(def, values);
    }
    const rows = ranges[0].length;
    const columns = ranges[0][0].length;
    for (const range of ranges) {
      if (range.length !== rows || range[0].length !== columns) {
        throw new H3FunctionError('ranges must be the same size');
      }
    }
    checkRows(rows);
    const results = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < columns; c++) {
        const cellValues = values.map((value) =>
          isRange(value) ? value[r][c] : value,
        );
        try {
          row.push(runOnce(def, cellValues));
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
  function runWithSets(def, args) {
    const values = def.params.map((param, i) => {
      const arg = args[i];
      if (param.type in SET_TYPES) {
        if (arg === undefined) {
          if (param.optional) {
            return [];
          }
          throw new H3FunctionError(`${param.name} is required`);
        }
        const item = { ...param, type: SET_TYPES[param.type] };
        // A repeating parameter takes each of the arguments from its place
        // on, as the arguments of SUM are taken.
        const given = param.repeating ? args.slice(i) : [arg];
        return given
          .flatMap((each) => (isRange(each) ? each.flat() : [each]))
          .filter((value) => !isBlank(value))
          .map((value) => convert(item, value));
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

  function run(def, args) {
    const last = def.params[def.params.length - 1];
    if (args.length > def.params.length && !(last && last.repeating)) {
      const most = def.params.length;
      const takes =
        most === 0
          ? 'takes no arguments'
          : `takes at most ${most} argument${most === 1 ? '' : 's'}`;
      throw new H3FunctionError(`${takes}, but was given ${args.length}`);
    }
    const usesSets =
      def.returns.shape !== 'value' ||
      def.params.some((param) => param.type in SET_TYPES);
    return usesSets ? runWithSets(def, args) : runForEachCell(def, args);
  }

  function call(name, args = []) {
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
