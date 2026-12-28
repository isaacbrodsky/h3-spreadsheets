// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The description of the functions that Excel reads, functions.json.
// https://learn.microsoft.com/office/dev/add-ins/excel/custom-functions-json

import { REPOSITORY } from '../build/bundle.ts';
import type { FunctionDef, Param } from '../core/definition.ts';

const SCHEMA =
  'https://developer.microsoft.com/json-schemas/office-js/custom-functions.schema.json';

/** The section of the reference for a function. */
function helpUrl(def: FunctionDef): string {
  return `${REPOSITORY}/blob/main/docs/api/${def.group}.md#h3_${def.name.toLowerCase()}`;
}

/**
 * Every parameter is of any type and is a matrix, so that Excel gives the
 * values as they are in the cells, a single value or a range alike, and
 * the core library can check them and say what is wrong with them. With a
 * type such as `string`, Excel would convert a number to text first.
 */
function parameter(param: Param) {
  return {
    name: param.name,
    description: param.description,
    type: 'any',
    dimensionality: 'matrix',
    ...(param.optional ? { optional: true } : {}),
    // Excel then takes any number of arguments for it, each a range.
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
      // A result is always a matrix: one cell for a single value.
      result: { type: 'any', dimensionality: 'matrix' },
      parameters: def.params.map(parameter),
    })),
  };
}
