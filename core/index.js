// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import * as h3 from 'h3-js';
import { functions } from '../functions/index.js';
import { createRuntime } from './runtime.js';

export { functions };
export { H3FunctionError } from './errors.js';

/** A runtime for every function in the table, backed by h3-js. */
export function create(options) {
  return createRuntime(h3, functions, options);
}
