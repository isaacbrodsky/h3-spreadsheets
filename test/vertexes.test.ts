// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, assertFails, call, column, rows } from './helpers.ts';

const VERTEX = '229283082803ffff';
const VERTEXES = [
  '229283082803ffff',
  '23928308280bffff',
  '22928308280fffff',
  '23928308280fffff',
  '229283082807ffff',
  '239283082803ffff',
];
const PENTAGON = '8009fffffffffff';
// Has the form of a vertex, but its cell does not exist.
const NOT_A_VERTEX = '20ffffffffffffff';

test('CELL_TO_VERTEX', () => {
  assert.equal(call('CELL_TO_VERTEX', CELL, 0), VERTEX);
  assert.equal(call('CELL_TO_VERTEX', '', 0), '');
  assert.equal(call('CELL_TO_VERTEX', CELL, ''), '');
  assert.deepEqual(
    call('CELL_TO_VERTEX', CELL, column(0, 1, 2, 3, 4, 5)),
    column(...VERTEXES),
  );
  assertFails(
    'H3_CELL_TO_VERTEX: Argument was outside of acceptable range',
    'CELL_TO_VERTEX',
    CELL,
    6,
  );
  // A pentagon has five.
  assertFails(
    'H3_CELL_TO_VERTEX: Argument was outside of acceptable range',
    'CELL_TO_VERTEX',
    PENTAGON,
    5,
  );
  assertFails(
    'H3_CELL_TO_VERTEX: vertex_num must be a whole number',
    'CELL_TO_VERTEX',
    CELL,
    'x',
  );
});

test('CELL_TO_VERTEXES', () => {
  assert.deepEqual(call('CELL_TO_VERTEXES', CELL), column(...VERTEXES));
  assert.equal(rows('CELL_TO_VERTEXES', PENTAGON).length, 5);
  assert.equal(call('CELL_TO_VERTEXES', ''), '');
  assertFails(
    'H3_CELL_TO_VERTEXES: cell is not a valid H3 cell: "80fffffffffffff"',
    'CELL_TO_VERTEXES',
    '80fffffffffffff',
  );
});

test('VERTEX_TO_LAT, VERTEX_TO_LNG and VERTEX_TO_LATLNG', () => {
  assert.equal(call('VERTEX_TO_LAT', VERTEX), 37.775197782893386);
  assert.equal(call('VERTEX_TO_LNG', VERTEX), -122.41719971841658);
  assert.deepEqual(call('VERTEX_TO_LATLNG', VERTEX), [
    [37.775197782893386, -122.41719971841658],
  ]);
  assert.equal(call('VERTEX_TO_LAT', ''), '');
  assert.equal(call('VERTEX_TO_LATLNG', ''), '');
});

test('the vertexes of a cell are the corners of its boundary', () => {
  const vertexes = rows('CELL_TO_VERTEXES', CELL);
  const boundary = rows('CELL_TO_BOUNDARY', CELL);
  assert.deepEqual(
    rows('VERTEX_TO_LAT', vertexes).flat(),
    boundary.map((p) => p[0]),
  );
  assert.deepEqual(
    rows('VERTEX_TO_LNG', vertexes).flat(),
    boundary.map((p) => p[1]),
  );
});

test('VERTEX_TO_LATLNG_WKT and VERTEX_TO_LATLNG_GEOJSON', () => {
  assert.equal(
    call('VERTEX_TO_LATLNG_WKT', VERTEX),
    'POINT(-122.417199718417 37.7751977828934)',
  );
  assert.equal(
    call('VERTEX_TO_LATLNG_GEOJSON', VERTEX),
    '{"type":"Point","coordinates":[-122.417199718417,37.7751977828934]}',
  );
});

test('an index that is not a vertex is an error', () => {
  for (const name of [
    'VERTEX_TO_LAT',
    'VERTEX_TO_LNG',
    'VERTEX_TO_LATLNG',
    'VERTEX_TO_LATLNG_WKT',
    'VERTEX_TO_LATLNG_GEOJSON',
  ]) {
    assertFails(
      `H3_${name}: vertex is not a valid H3 vertex: "${NOT_A_VERTEX}"`,
      name,
      NOT_A_VERTEX,
    );
  }
});

test('IS_VALID_VERTEX', () => {
  assert.equal(call('IS_VALID_VERTEX', VERTEX), true);
  assert.equal(call('IS_VALID_VERTEX', ` ${VERTEX.toUpperCase()} `), true);
  assert.equal(call('IS_VALID_VERTEX', CELL), false);
  assert.equal(call('IS_VALID_VERTEX', NOT_A_VERTEX), false);
  assert.equal(call('IS_VALID_VERTEX', 5), false);
  assert.equal(call('IS_VALID_VERTEX', ''), '');
});
