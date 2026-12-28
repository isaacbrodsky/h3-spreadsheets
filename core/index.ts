// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import * as h3 from 'h3-js';
import { functions } from '../functions/index.ts';
import { createRuntime, type Options, type Runtime } from './runtime.ts';

export { functions };
export { H3FunctionError } from './errors.ts';
export type * from './definition.ts';
export type { Limits, Options, Runtime } from './runtime.ts';

/** Creates a runtime for every function in the table, backed by h3-js. */
export function create(options?: Options): Runtime {
  const checks = {
    cell: h3.isValidCell,
    edge: h3.isValidDirectedEdge,
    vertex: h3.isValidVertex,
  };
  return createRuntime(h3, functions, checks, options);
}
