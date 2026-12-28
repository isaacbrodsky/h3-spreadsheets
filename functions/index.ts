// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The function table: every spreadsheet function, with what is needed to
// run it and to describe it to the spreadsheet. What a definition holds is
// described with its type, `Definition`, in ../core/definition.ts.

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
