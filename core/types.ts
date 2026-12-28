// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import type {
  CellValue,
  IndexChecks,
  IndexType,
  Param,
  ParamTypes,
  Value,
  ValueType,
} from './definition.ts';
import { H3FunctionError } from './errors.ts';

// The message H3 itself gives for a resolution that is out of range. Some
// h3-js functions do not check the resolution, so it is checked here.
const RES_DOMAIN = 'Resolution argument was outside of acceptable range';

const HEX = /^[0-9a-f]{1,16}$/;
const MAX_INT = 2 ** 31 - 1;

const EXAMPLES: Record<IndexType, string> = {
  cell: '8928308280fffff',
  edge: '115283473fffffff',
  vertex: '22528340bfffffff',
};

/** A blank cell. Sheets passes '', and Excel may pass null. */
export function isBlank(value: CellValue): value is null | '' {
  return value === null || value === '';
}

function isWholeNumber(value: Value): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

const KINDS: Record<IndexType, string> = {
  cell: 'cell',
  edge: 'directed edge',
  vertex: 'vertex',
};

/**
 * Index text as H3 writes it: in lower case, without leading zeros. Text
 * that is not hexadecimal is not an index, and gives an empty string.
 */
export function canonical(text: string): string {
  const index = text
    .trim()
    .toLowerCase()
    .replace(/^0+(?=.)/, '');
  return HEX.test(index) ? index : '';
}

/** Checks an index of one kind and converts it to the form H3 writes. */
function index(type: IndexType) {
  return (value: Value, param: Param, checks: IndexChecks): string => {
    if (typeof value !== 'string') {
      throw new H3FunctionError(
        `${param.name} must be an H3 ${KINDS[type]} as text, such as "${EXAMPLES[type]}"`,
      );
    }
    const text = canonical(value);
    if (text === '' || !checks[type](text)) {
      throw new H3FunctionError(
        `${param.name} is not a valid H3 ${KINDS[type]}: "${value}"`,
      );
    }
    return text;
  };
}

/**
 * Checks and converts one argument value, by the type of its parameter.
 *
 * Spreadsheet numbers are double-precision, which cannot hold a 64-bit H3
 * index, so an index is always text. H3 does not check most indexes, and
 * can return a wrong answer for an invalid one, so each index is checked
 * here.
 */
const converters: {
  [T in ValueType]: (
    value: Value,
    param: Param,
    checks: IndexChecks,
  ) => ParamTypes[T];
} = {
  cell: index('cell'),
  edge: index('edge'),
  vertex: index('vertex'),
  res(value, param) {
    if (!isWholeNumber(value)) {
      throw new H3FunctionError(`${param.name} must be a whole number`);
    }
    if (value < 0 || value > 15) {
      throw new H3FunctionError(RES_DOMAIN);
    }
    return value;
  },
  int(value, param) {
    if (!isWholeNumber(value)) {
      throw new H3FunctionError(`${param.name} must be a whole number`);
    }
    // H3 takes a 32-bit number, and a larger one would wrap around.
    if (Math.abs(value) > MAX_INT) {
      throw new H3FunctionError(`${param.name} is out of range: ${value}`);
    }
    return value;
  },
  whole(value, param) {
    if (!isWholeNumber(value)) {
      throw new H3FunctionError(`${param.name} must be a whole number`);
    }
    return value;
  },
  number(value, param) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new H3FunctionError(`${param.name} must be a number`);
    }
    return value;
  },
  text(value, param) {
    if (typeof value !== 'string') {
      throw new H3FunctionError(`${param.name} must be text`);
    }
    return value;
  },
  any(value) {
    return value;
  },
};

/** The parameter types a function definition can use for one value. */
export const VALUE_TYPES: readonly string[] = Object.keys(converters);

/** A value that is not blank, as the type of a parameter calls for. */
export function convert<T extends ValueType>(
  param: Param,
  type: T,
  value: Value,
  checks: IndexChecks,
): ParamTypes[T] {
  return converters[type](value, param, checks);
}
