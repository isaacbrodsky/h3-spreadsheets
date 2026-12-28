// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import type {
  CellValue,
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

/** A blank cell. Sheets passes '', and Excel may pass null. */
export function isBlank(value: CellValue): value is null | '' {
  return value === null || value === '';
}

function isWholeNumber(value: Value): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

/**
 * Checks and converts one argument value, by the type of its parameter.
 *
 * Spreadsheet numbers are double-precision, which cannot hold a 64-bit H3
 * index, so an index is always text.
 */
const converters: {
  [T in ValueType]: (value: Value, param: Param) => ParamTypes[T];
} = {
  index(value, param) {
    if (typeof value !== 'string') {
      throw new H3FunctionError(
        `${param.name} must be an H3 index as text, such as "8928308280fffff"`,
      );
    }
    const text = value.trim().toLowerCase();
    if (!HEX.test(text)) {
      throw new H3FunctionError(`${param.name} is not an H3 index: "${value}"`);
    }
    // Canonical form has no leading zeros.
    return text.replace(/^0+(?=.)/, '');
  },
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
): ParamTypes[T] {
  return converters[type](value, param);
}
