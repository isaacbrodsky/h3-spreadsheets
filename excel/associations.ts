// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The source of the functions that Excel calls: one for each function in
// the table, registered under its id in functions.json.

import type { FunctionDef } from '../core/definition.ts';

const START = `(function () {
  /**
   * Makes the function that Excel calls for a formula.
   *
   * Excel gives each argument as a range, which is an array of rows, and
   * gives null for an optional argument that is left out. The result goes
   * back as a range too: one cell for a single value. An error becomes
   * #VALUE! in the cell, with its message on the cell's error indicator.
   *
   * Excel gives the arguments of a repeating parameter as one array, with
   * a range for each. They are passed on as arguments of their own.
   */
  function formula(name, parameters, repeating) {
    return function () {
      var args = Array.prototype.slice.call(arguments, 0, parameters);
      if (repeating) {
        args = args.concat(args.pop() || []);
      }
      var result;
      try {
        result = H3Core.call(name, args);
      } catch (error) {
        throw new CustomFunctions.Error(
          CustomFunctions.ErrorCode.invalidValue,
          String((error && error.message) || error)
        );
      }
      return Array.isArray(result) ? result : [[result]];
    };
  }
`;

const END = '})();';

function association(def: FunctionDef): string {
  const id = JSON.stringify(def.name);
  const repeating = def.params.some((param) => param.repeating);
  return `  CustomFunctions.associate(${id}, formula(${id}, ${def.params.length}, ${repeating}));`;
}

export function associations(functions: readonly FunctionDef[]): string {
  return [START, ...functions.map(association), END].join('\n');
}
