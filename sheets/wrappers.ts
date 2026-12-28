// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Generates the formula functions of the Google Sheets script from the
// function table. Apps Script has no modules, and a formula can only call a
// function declared at the top level of the script, so each function in the
// table gets a top-level function that calls into the bundle.

import {
  SET_TYPES,
  isSetType,
  type FunctionDef,
  type Param,
  type ParamType,
} from '../core/definition.ts';

export const PREFIX = 'H3_';

// The JSDoc types that Google Sheets shows in a formula's help.
const JSDOC_TYPES: Record<ParamType, string> = {
  cell: 'string',
  edge: 'string',
  vertex: 'string',
  res: 'number',
  int: 'number',
  whole: 'number',
  number: 'number',
  text: 'string',
  any: '*',
  cells: 'string[]',
  ints: 'number[]',
};

function paramLine(param: Param): string {
  const name = param.optional ? `[${param.name}]` : param.name;
  // A repeating parameter is shown as a rest parameter, like those in the
  // help of SUM.
  const type =
    param.repeating && isSetType(param.type)
      ? `...${JSDOC_TYPES[SET_TYPES[param.type]]}`
      : JSDOC_TYPES[param.type];
  return ` * @param {${type}} ${name} ${param.description}`;
}

/** Generates the source of the top-level function for one definition. */
export function wrapper(def: FunctionDef): string {
  const names = def.params.map((param) => param.name).join(', ');
  return [
    '/**',
    ` * ${def.description}`,
    ' *',
    ...def.params.map(paramLine),
    ` * @return ${def.returns.description}`,
    ' * @customfunction',
    ' */',
    `function ${PREFIX}${def.name}(${names}) {`,
    // With `arguments`, an extra argument is passed on, so that it can be
    // reported, and an omitted one is not passed as `undefined`.
    `  return H3Core.call('${def.name}', Array.prototype.slice.call(arguments));`,
    '}',
  ].join('\n');
}

export function wrappers(functions: readonly FunctionDef[]): string {
  return functions.map(wrapper).join('\n\n');
}
