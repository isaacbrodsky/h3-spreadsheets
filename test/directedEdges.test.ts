// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, assertFails, call, column, geometry, rows } from './helpers.ts';

const NEIGHBOR = '8928308280bffff';
const EDGE = '16928308280fffff';
const PENTAGON = '8009fffffffffff';
const NOT_AN_EDGE = `edge is not a valid H3 directed edge: "${CELL}"`;

test('CELLS_TO_DIRECTED_EDGE', () => {
  assert.equal(call('CELLS_TO_DIRECTED_EDGE', CELL, NEIGHBOR), EDGE);
  assert.equal(call('CELLS_TO_DIRECTED_EDGE', '', NEIGHBOR), '');
  assert.equal(call('CELLS_TO_DIRECTED_EDGE', CELL, ''), '');
  assert.deepEqual(
    call('CELLS_TO_DIRECTED_EDGE', CELL, column(NEIGHBOR, '')),
    column(EDGE, ''),
  );
  for (const destination of [CELL, '89754e64993ffff']) {
    assertFails(
      'H3_CELLS_TO_DIRECTED_EDGE: Cell arguments were not neighbors',
      'CELLS_TO_DIRECTED_EDGE',
      CELL,
      destination,
    );
  }
});

test('IS_VALID_DIRECTED_EDGE', () => {
  assert.equal(call('IS_VALID_DIRECTED_EDGE', EDGE), true);
  assert.equal(call('IS_VALID_DIRECTED_EDGE', ` ${EDGE.toUpperCase()} `), true);
  assert.equal(call('IS_VALID_DIRECTED_EDGE', CELL), false);
  assert.equal(call('IS_VALID_DIRECTED_EDGE', 'not an edge'), false);
  assert.equal(call('IS_VALID_DIRECTED_EDGE', 5), false);
  assert.equal(call('IS_VALID_DIRECTED_EDGE', ''), '');
});

test('GET_DIRECTED_EDGE_ORIGIN and GET_DIRECTED_EDGE_DESTINATION', () => {
  assert.equal(call('GET_DIRECTED_EDGE_ORIGIN', EDGE), CELL);
  assert.equal(call('GET_DIRECTED_EDGE_DESTINATION', EDGE), NEIGHBOR);
  assert.equal(call('GET_DIRECTED_EDGE_ORIGIN', ''), '');
  assert.equal(call('GET_DIRECTED_EDGE_DESTINATION', ''), '');
});

test('REVERSE_DIRECTED_EDGE', () => {
  const reversed = call('REVERSE_DIRECTED_EDGE', EDGE);
  assert.equal(reversed, '11928308280bffff');
  assert.equal(reversed, call('CELLS_TO_DIRECTED_EDGE', NEIGHBOR, CELL));
  assert.equal(call('REVERSE_DIRECTED_EDGE', reversed), EDGE);
});

test('DIRECTED_EDGE_TO_CELLS', () => {
  assert.deepEqual(call('DIRECTED_EDGE_TO_CELLS', EDGE), [[CELL, NEIGHBOR]]);
  assert.equal(call('DIRECTED_EDGE_TO_CELLS', ''), '');
});

test('ORIGIN_TO_DIRECTED_EDGES', () => {
  const edges = call('ORIGIN_TO_DIRECTED_EDGES', CELL);
  assert.deepEqual(
    edges,
    column(
      '11928308280fffff',
      '12928308280fffff',
      '13928308280fffff',
      '14928308280fffff',
      '15928308280fffff',
      '16928308280fffff',
    ),
  );
  assert.deepEqual(
    call('IS_VALID_DIRECTED_EDGE', edges),
    column(true, true, true, true, true, true),
  );
  // They lead to the six neighbors.
  assert.deepEqual(
    rows('GET_DIRECTED_EDGE_DESTINATION', edges).flat().sort(),
    rows('GRID_RING', CELL, 1).flat().sort(),
  );
  assert.equal(rows('ORIGIN_TO_DIRECTED_EDGES', PENTAGON).length, 5);
  assert.equal(call('ORIGIN_TO_DIRECTED_EDGES', ''), '');
});

test('DIRECTED_EDGE_TO_BOUNDARY', () => {
  assert.deepEqual(call('DIRECTED_EDGE_TO_BOUNDARY', EDGE), [
    [37.775197782893386, -122.41719971841658],
    [37.77688044840227, -122.41612835779269],
  ]);
  // An edge of a pentagon that crosses an edge of the icosahedron.
  assert.equal(rows('DIRECTED_EDGE_TO_BOUNDARY', '121083ffffffffff').length, 3);
  assert.equal(call('DIRECTED_EDGE_TO_BOUNDARY', ''), '');
});

test('DIRECTED_EDGE_TO_BOUNDARY_WKT and DIRECTED_EDGE_TO_BOUNDARY_GEOJSON', () => {
  assert.equal(
    call('DIRECTED_EDGE_TO_BOUNDARY_WKT', EDGE),
    'LINESTRING(-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023)',
  );
  const geojson = call('DIRECTED_EDGE_TO_BOUNDARY_GEOJSON', EDGE);
  assert.equal(
    geojson,
    '{"type":"LineString","coordinates":[[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023]]}',
  );
  assert.equal(geometry(geojson).type, 'LineString');
  assert.equal(call('DIRECTED_EDGE_TO_BOUNDARY_WKT', ''), '');
});

test('a cell in place of a directed edge is an error', () => {
  for (const name of [
    'GET_DIRECTED_EDGE_ORIGIN',
    'GET_DIRECTED_EDGE_DESTINATION',
    'REVERSE_DIRECTED_EDGE',
    'DIRECTED_EDGE_TO_CELLS',
    'DIRECTED_EDGE_TO_BOUNDARY',
    'DIRECTED_EDGE_TO_BOUNDARY_WKT',
    'DIRECTED_EDGE_TO_BOUNDARY_GEOJSON',
  ]) {
    assertFails(`H3_${name}: ${NOT_AN_EDGE}`, name, CELL);
  }
});
