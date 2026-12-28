// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, assertFails, call, column } from './helpers.js';

test('GRID_DISK', () => {
  assert.deepEqual(call('GRID_DISK', CELL, 0), column(CELL));
  assert.deepEqual(
    call('GRID_DISK', CELL, 1).flat().sort(),
    [
      '8928308280bffff',
      '8928308280fffff',
      '89283082803ffff',
      '89283082807ffff',
      '89283082873ffff',
      '89283082877ffff',
      '8928308283bffff',
    ].sort(),
  );
  assert.equal(call('GRID_DISK', CELL, 2).length, 19);
  assert.equal(call('GRID_DISK', '', 1), '');
});

test('GRID_DISK errors', () => {
  assertFails(
    'H3_GRID_DISK: Argument was outside of acceptable range',
    'GRID_DISK',
    CELL,
    -1,
  );
  assertFails(
    'H3_GRID_DISK: the result is 120601 rows, more than the limit of 100000',
    'GRID_DISK',
    CELL,
    200,
  );
  assertFails(
    'H3_GRID_DISK: origin must be a single value, not a range',
    'GRID_DISK',
    column(CELL, CELL),
    1,
  );
});
