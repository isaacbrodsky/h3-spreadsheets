// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The entry point of the bundle in the Excel add-in. The build makes it
// the global `H3Core`, which the generated formula functions call.

import { create, type Argument, type Result } from '../core/index.ts';

// Excel puts the namespace of the add-in and a period before the name of
// a function: H3GEO.LATLNG_TO_CELL.
const runtime = create({ prefix: 'H3GEO.' });

export function call(name: string, args: readonly Argument[]): Result {
  return runtime.call(name, args);
}
