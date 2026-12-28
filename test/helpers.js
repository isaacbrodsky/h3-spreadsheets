// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { create } from '../core/index.ts';

const runtime = create({ prefix: 'H3_' });

/** Calls a function as a formula would, by its name without the prefix. */
export function call(name, ...args) {
  return runtime.call(name, args);
}

/** Asserts that a call fails with exactly this message. */
export function assertFails(message, name, ...args) {
  assert.throws(() => call(name, ...args), { message });
}

/** A range of one column, as a spreadsheet passes it. */
export function column(...values) {
  return values.map((value) => [value]);
}

export const CELL = '8928308280fffff';
