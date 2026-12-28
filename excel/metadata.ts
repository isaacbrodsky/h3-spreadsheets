// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Generates functions.json, which describes the functions to Excel.
// https://learn.microsoft.com/office/dev/add-ins/excel/custom-functions-json

import { REPOSITORY } from '../build/bundle.ts';
import type { FunctionDef, Param } from '../core/definition.ts';

const SCHEMA =
  'https://developer.microsoft.com/json-schemas/office-js/custom-functions.schema.json';

/** The URL of the section of the reference for a function. */
function helpUrl(def: FunctionDef): string {
  return `${REPOSITORY}/blob/main/docs/api/${def.group}.md#h3_${def.name.toLowerCase()}`;
}

/**
 * Every parameter is an `any` matrix, so that Excel passes the values of
 * the cells unchanged, whether one cell or a range. The core library then
 * checks them and reports errors. With a type such as `string`, Excel
 * would convert a number to text first.
 */
function parameter(param: Param) {
  return {
    name: param.name,
    description: param.description,
    type: 'any',
    dimensionality: 'matrix',
    ...(param.optional ? { optional: true } : {}),
    // With `repeating`, Excel takes any number of arguments, each a range.
    ...(param.repeating ? { repeating: true } : {}),
  };
}

export function metadata(functions: readonly FunctionDef[]) {
  return {
    $schema: SCHEMA,
    functions: functions.map((def) => ({
      id: def.name,
      name: def.name,
      description: def.description,
      helpUrl: helpUrl(def),
      // A result is always a matrix. A single value is a matrix of one cell.
      result: { type: 'any', dimensionality: 'matrix' },
      parameters: def.params.map(parameter),
    })),
  };
}
