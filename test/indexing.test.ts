// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CELL,
  assertFails,
  call,
  column,
  geometry,
  list,
  rows,
  text,
} from './helpers.ts';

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
    'H3_CELL_TO_LAT: cell must be an H3 cell as text, such as "8928308280fffff"',
    'CELL_TO_LAT',
    617700169958293503,
  );
  assertFails(
    'H3_CELL_TO_LAT: cell is not a valid H3 cell: "not a cell"',
    'CELL_TO_LAT',
    'not a cell',
  );
});

const PENTAGON = '8009fffffffffff';

test('CELL_TO_LATLNG', () => {
  assert.deepEqual(call('CELL_TO_LATLNG', CELL), [
    [37.77670234943569, -122.41845932318311],
  ]);
  assert.equal(call('CELL_TO_LATLNG', ''), '');
  assertFails(
    'H3_CELL_TO_LATLNG: cell must be a single value, not a range',
    'CELL_TO_LATLNG',
    column(CELL, CELL),
  );
});

test('CELL_TO_LATLNG_WKT and CELL_TO_LATLNG_GEOJSON', () => {
  assert.equal(
    call('CELL_TO_LATLNG_WKT', CELL),
    'POINT(-122.418459323183 37.7767023494357)',
  );
  assert.equal(
    text('CELL_TO_LATLNG_GEOJSON', CELL),
    '{"type":"Point","coordinates":[-122.418459323183,37.7767023494357]}',
  );
  assert.deepEqual(geometry(text('CELL_TO_LATLNG_GEOJSON', CELL)), {
    type: 'Point',
    coordinates: [-122.418459323183, 37.7767023494357],
  });
  assert.deepEqual(
    rows('CELL_TO_LATLNG_WKT', column(CELL, '')),
    column('POINT(-122.418459323183 37.7767023494357)', ''),
  );
});

test('CELL_TO_BOUNDARY', () => {
  const boundary = rows('CELL_TO_BOUNDARY', CELL);
  assert.equal(boundary.length, 6);
  assert.deepEqual(boundary[0], [37.775197782893386, -122.41719971841658]);
  assert.equal(rows('CELL_TO_BOUNDARY', PENTAGON).length, 5);
  // A pentagon whose edges cross the edges of the icosahedron.
  assert.equal(rows('CELL_TO_BOUNDARY', '81083ffffffffff').length, 10);
  assert.equal(call('CELL_TO_BOUNDARY', ''), '');
});

test('CELL_TO_BOUNDARY_WKT', () => {
  assert.equal(
    call('CELL_TO_BOUNDARY_WKT', CELL),
    'POLYGON((-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023,-122.417387976176 37.7783850049309,-122.419718954148 37.7782068726224,-122.420790245419 37.7765242069932,-122.419530628073 37.7750196737926,-122.417199718417 37.7751977828934))',
  );
});

test('CELL_TO_BOUNDARY_GEOJSON', () => {
  assert.equal(
    text('CELL_TO_BOUNDARY_GEOJSON', CELL),
    '{"type":"Polygon","coordinates":[[[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023],[-122.417387976176,37.7783850049309],[-122.419718954148,37.7782068726224],[-122.420790245419,37.7765242069932],[-122.419530628073,37.7750196737926],[-122.417199718417,37.7751977828934]]]}',
  );
  // The ring is closed: the first point is repeated at the end.
  const ring = (cell: string): unknown[] =>
    list(list(geometry(text('CELL_TO_BOUNDARY_GEOJSON', cell)).coordinates)[0]);
  assert.equal(ring(CELL).length, 7);
  assert.deepEqual(ring(CELL)[0], ring(CELL)[6]);
  assert.equal(ring(PENTAGON).length, 6);
  assert.equal(ring('81083ffffffffff').length, 11);
});

test('a required blank skips validation of other values in the same row', () => {
  assert.deepEqual(
    call(
      'LATLNG_TO_CELL',
      column('', 37.7759, 'bad'),
      column('bad', -122.418, ''),
      9,
    ),
    column('', CELL, ''),
  );
});
