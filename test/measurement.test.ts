// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Result } from '../core/index.ts';
import { CELL, assertFails, call, column, number } from './helpers.ts';

const EDGE = '16928308280fffff';

/** Checks that a result is the expected number, to `digits` significant digits. */
function close(actual: Result, expected: number, digits = 9): void {
  assert.ok(typeof actual === 'number');
  assert.equal(actual.toPrecision(digits), expected.toPrecision(digits));
}

test('CELL_AREA', () => {
  close(call('CELL_AREA', CELL, 'km^2'), 0.109398189);
  close(call('CELL_AREA', CELL, 'm^2'), 109398.189);
  close(call('CELL_AREA', CELL, 'rads^2'), 2.69521827e-9);
  // The default unit is km^2.
  assert.equal(call('CELL_AREA', CELL), call('CELL_AREA', CELL, 'km^2'));
  assert.equal(call('CELL_AREA', CELL, ''), call('CELL_AREA', CELL, 'km^2'));
  assert.equal(call('CELL_AREA', '', 'km^2'), '');
  assert.deepEqual(
    call('CELL_AREA', column(CELL, ''), 'm^2'),
    column(number('CELL_AREA', CELL, 'm^2'), ''),
  );
});

test('units can be in upper case, with spaces around them or without the ^', () => {
  for (const unit of ['km2', 'KM^2', ' km^2 ', 'Km2']) {
    assert.equal(
      call('CELL_AREA', CELL, unit),
      call('CELL_AREA', CELL, 'km^2'),
    );
  }
  assert.equal(call('EDGE_LENGTH', EDGE, 'M'), call('EDGE_LENGTH', EDGE, 'm'));
});

test('a caret is only for the square of an area unit', () => {
  for (const unit of ['k^m2', '^km2', 'km^^2', 'km^']) {
    assertFails(
      'H3_CELL_AREA: unit must be "km^2", "m^2" or "rads^2"',
      'CELL_AREA',
      CELL,
      unit,
    );
  }
  assertFails(
    'H3_EDGE_LENGTH: unit must be "km", "m" or "rads"',
    'EDGE_LENGTH',
    EDGE,
    'k^m',
  );
});

test('CELL_AREA errors', () => {
  assertFails(
    'H3_CELL_AREA: cell is not a valid H3 cell: "80fffffffffffff"',
    'CELL_AREA',
    '80fffffffffffff',
  );
  assertFails(
    'H3_CELL_AREA: unit must be "km^2", "m^2" or "rads^2"',
    'CELL_AREA',
    CELL,
    'km',
  );
  assertFails('H3_CELL_AREA: unit must be text', 'CELL_AREA', CELL, 2);
});

test('EDGE_LENGTH', () => {
  close(call('EDGE_LENGTH', EDGE, 'km'), 0.209462075);
  close(call('EDGE_LENGTH', EDGE, 'm'), 209.462075);
  close(call('EDGE_LENGTH', EDGE, 'rads'), 3.2877388e-5);
  assert.equal(call('EDGE_LENGTH', EDGE), call('EDGE_LENGTH', EDGE, 'km'));
  assert.equal(call('EDGE_LENGTH', ''), '');
  assertFails(
    'H3_EDGE_LENGTH: edge is not a valid H3 directed edge: "8928308280fffff"',
    'EDGE_LENGTH',
    CELL,
  );
  assertFails(
    'H3_EDGE_LENGTH: unit must be "km", "m" or "rads"',
    'EDGE_LENGTH',
    EDGE,
    'km^2',
  );
});

test('GREAT_CIRCLE_DISTANCE', () => {
  close(call('GREAT_CIRCLE_DISTANCE', 0, 0, 0, 90, 'km'), 10007.554678, 11);
  close(call('GREAT_CIRCLE_DISTANCE', 0, 0, 0, 90, 'm'), 10007554.678, 11);
  close(call('GREAT_CIRCLE_DISTANCE', 0, 0, 0, 90, 'rads'), Math.PI / 2);
  assert.equal(
    call('GREAT_CIRCLE_DISTANCE', 0, 0, 0, 90),
    call('GREAT_CIRCLE_DISTANCE', 0, 0, 0, 90, 'km'),
  );
  assert.equal(call('GREAT_CIRCLE_DISTANCE', 0, 0, 0, 0), 0);
  assert.equal(call('GREAT_CIRCLE_DISTANCE', 0, 0, '', 90), '');
  // One point and a column of points.
  assert.deepEqual(
    call('GREAT_CIRCLE_DISTANCE', 0, 0, column(0, 0), column(0, ''), 'rads'),
    column(0, ''),
  );
  assertFails(
    'H3_GREAT_CIRCLE_DISTANCE: unit must be "km", "m" or "rads"',
    'GREAT_CIRCLE_DISTANCE',
    0,
    0,
    0,
    90,
    'miles',
  );
  assertFails(
    'H3_GREAT_CIRCLE_DISTANCE: lat2 must be a number',
    'GREAT_CIRCLE_DISTANCE',
    0,
    0,
    'x',
    90,
  );
});

test('GET_HEXAGON_AREA_AVG', () => {
  close(call('GET_HEXAGON_AREA_AVG', 9, 'km^2'), 0.105332513);
  close(call('GET_HEXAGON_AREA_AVG', 9, 'm^2'), 105332.513);
  assert.equal(
    call('GET_HEXAGON_AREA_AVG', 9),
    call('GET_HEXAGON_AREA_AVG', 9, 'km^2'),
  );
  assert.equal(call('GET_HEXAGON_AREA_AVG', ''), '');
  assertFails(
    'H3_GET_HEXAGON_AREA_AVG: Resolution argument was outside of acceptable range',
    'GET_HEXAGON_AREA_AVG',
    16,
  );
  assertFails(
    'H3_GET_HEXAGON_AREA_AVG: unit must be "km^2" or "m^2"',
    'GET_HEXAGON_AREA_AVG',
    9,
    'rads^2',
  );
});

test('GET_HEXAGON_EDGE_LENGTH_AVG', () => {
  assert.equal(call('GET_HEXAGON_EDGE_LENGTH_AVG', 9, 'km'), 0.200786148);
  assert.equal(call('GET_HEXAGON_EDGE_LENGTH_AVG', 9, 'm'), 200.7861476);
  assert.equal(call('GET_HEXAGON_EDGE_LENGTH_AVG', 9), 0.200786148);
  assertFails(
    'H3_GET_HEXAGON_EDGE_LENGTH_AVG: Resolution argument was outside of acceptable range',
    'GET_HEXAGON_EDGE_LENGTH_AVG',
    16,
  );
  assertFails(
    'H3_GET_HEXAGON_EDGE_LENGTH_AVG: unit must be "km" or "m"',
    'GET_HEXAGON_EDGE_LENGTH_AVG',
    9,
    'rads',
  );
});
