// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The entry point of the bundle in the Excel add-in. The build makes it
// the global `H3Core`, which the generated formula functions call.

import { create } from '../core/index.js';

// In Excel a function is named with the namespace of its add-in and a
// period: H3.LATLNG_TO_CELL.
const runtime = create({ prefix: 'H3.' });

export function call(name, args) {
  return runtime.call(name, args);
}
