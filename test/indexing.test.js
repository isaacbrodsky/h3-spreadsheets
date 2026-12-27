// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, assertFails, call, column } from './helpers.js';

test('LATLNG_TO_CELL', () => {
  assert.equal(call('LATLNG_TO_CELL', 37.7759, -122.418, 9), CELL);
  assert.equal(call('LATLNG_TO_CELL', 0, 0, 0), '8075fffffffffff');
});

test('LATLNG_TO_CELL for a column of points', () => {
  assert.deepEqual(
    call('LATLNG_TO_CELL', column(37.7759, 0, ''), column(-122.418, 0, 5), 9),
    column(CELL, '89754e64993ffff', ''),
  );
});

test('LATLNG_TO_CELL errors', () => {
  assertFails(
    'H3_LATLNG_TO_CELL: Resolution argument was outside of acceptable range',
    'LATLNG_TO_CELL',
    37.7759,
    -122.418,
    16,
  );
  assertFails(
    'H3_LATLNG_TO_CELL: res must be a whole number',
    'LATLNG_TO_CELL',
    37.7759,
    -122.418,
    9.5,
  );
  assertFails(
    'H3_LATLNG_TO_CELL: lat must be a number',
    'LATLNG_TO_CELL',
    'north',
    -122.418,
    9,
  );
  assertFails(
    'H3_LATLNG_TO_CELL: res is required',
    'LATLNG_TO_CELL',
    37.7759,
    -122.418,
  );
});

test('CELL_TO_LAT and CELL_TO_LNG', () => {
  assert.equal(call('CELL_TO_LAT', CELL), 37.77670234943569);
  assert.equal(call('CELL_TO_LNG', CELL), -122.41845932318311);
  assert.equal(call('CELL_TO_LAT', '8928308280FFFFF'), 37.77670234943569);
  assert.equal(call('CELL_TO_LAT', ''), '');
});

test('CELL_TO_LAT errors', () => {
  assertFails(
    'H3_CELL_TO_LAT: cell must be an H3 index as text, such as "8928308280fffff"',
    'CELL_TO_LAT',
    617700169958293503,
  );
  assertFails(
    'H3_CELL_TO_LAT: cell is not an H3 index: "not a cell"',
    'CELL_TO_LAT',
    'not a cell',
  );
});
