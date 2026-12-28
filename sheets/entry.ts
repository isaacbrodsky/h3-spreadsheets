// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The entry point of the bundle in the Google Sheets script. The build makes it
// the global `H3Core`, which the generated formula functions call.

import { create, type Argument, type Result } from '../core/index.ts';

const runtime = create({ prefix: 'H3_' });

export function call(name: string, args: readonly Argument[]): Result {
  return runtime.call(name, args);
}
