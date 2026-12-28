// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The function table: every spreadsheet function, with its implementation
// and help text. See `Definition` in ../core/definition.ts for the fields.

import type { FunctionDef } from '../core/definition.ts';
import { directedEdges } from './directedEdges.ts';
import { hierarchy } from './hierarchy.ts';
import { indexing } from './indexing.ts';
import { inspection } from './inspection.ts';
import { measurement } from './measurement.ts';
import { miscellaneous } from './miscellaneous.ts';
import { regions } from './regions.ts';
import { traversal } from './traversal.ts';
import { vertexes } from './vertexes.ts';

export const functions: readonly FunctionDef[] = [
  ...indexing,
  ...inspection,
  ...hierarchy,
  ...traversal,
  ...directedEdges,
  ...vertexes,
  ...measurement,
  ...regions,
  ...miscellaneous,
];
