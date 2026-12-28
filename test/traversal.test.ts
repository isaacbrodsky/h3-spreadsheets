// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, assertFails, call, column, rows } from './helpers.ts';

test('GRID_DISK', () => {
  assert.deepEqual(call('GRID_DISK', CELL, 0), column(CELL));
  assert.deepEqual(
    rows('GRID_DISK', CELL, 1).flat().sort(),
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
  assert.equal(rows('GRID_DISK', CELL, 2).length, 19);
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
    'H3_GRID_DISK: the result has 120601 rows, more than the limit of 100000',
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

const NEIGHBOR = '8928308280bffff';
const PENTAGON = '8009fffffffffff';
const COARSER = '872830828ffffff';
const FAR = '89754e64993ffff';
const NOT_A_CELL = '80fffffffffffff';
const RES_MISMATCH = 'Cell arguments had incompatible resolutions';
const FAILED =
  'The operation failed but a more specific error is not available';
const RING = [
  '89283082803ffff',
  '89283082807ffff',
  '8928308280bffff',
  '8928308283bffff',
  '89283082873ffff',
  '89283082877ffff',
];

test('GRID_DISK at a pentagon, and with an index that is not a cell', () => {
  assert.equal(rows('GRID_DISK', PENTAGON, 1).length, 6);
  assertFails(
    'H3_GRID_DISK: origin is not a valid H3 cell: "80fffffffffffff"',
    'GRID_DISK',
    NOT_A_CELL,
    1,
  );
});

test('GRID_DISTANCE', () => {
  assert.equal(call('GRID_DISTANCE', CELL, '8928308283bffff'), 1);
  assert.equal(call('GRID_DISTANCE', CELL, CELL), 0);
  assert.equal(
    call(
      'GRID_DISTANCE',
      call('LATLNG_TO_CELL', 37.77, -122.41, 9),
      call('LATLNG_TO_CELL', 37.8, -122.27, 9),
    ),
    41,
  );
  assert.equal(call('GRID_DISTANCE', '', CELL), '');
  assert.equal(call('GRID_DISTANCE', CELL, ''), '');
  // One origin and a column of destinations.
  assert.deepEqual(
    call('GRID_DISTANCE', CELL, column(NEIGHBOR, '', CELL)),
    column(1, '', 0),
  );
  assertFails(
    `H3_GRID_DISTANCE: ${RES_MISMATCH}`,
    'GRID_DISTANCE',
    CELL,
    COARSER,
  );
  assertFails(`H3_GRID_DISTANCE: ${FAILED}`, 'GRID_DISTANCE', CELL, FAR);
});

test('ARE_NEIGHBOR_CELLS', () => {
  assert.equal(call('ARE_NEIGHBOR_CELLS', CELL, NEIGHBOR), true);
  assert.equal(call('ARE_NEIGHBOR_CELLS', CELL, CELL), false);
  assert.equal(call('ARE_NEIGHBOR_CELLS', CELL, FAR), false);
  assert.equal(call('ARE_NEIGHBOR_CELLS', CELL, ''), '');
  assertFails(
    `H3_ARE_NEIGHBOR_CELLS: ${RES_MISMATCH}`,
    'ARE_NEIGHBOR_CELLS',
    CELL,
    COARSER,
  );
});

test('GRID_DISK_DISTANCES', () => {
  assert.deepEqual(call('GRID_DISK_DISTANCES', CELL, 0), [[CELL, 0]]);
  const disk = rows('GRID_DISK_DISTANCES', CELL, 1);
  assert.deepEqual(disk[0], [CELL, 0]);
  assert.deepEqual(
    disk.slice(1).sort(),
    RING.map((cell) => [cell, 1]),
  );
  assert.equal(rows('GRID_DISK_DISTANCES', PENTAGON, 1).length, 6);
  assert.equal(call('GRID_DISK_DISTANCES', '', 1), '');
});

test('GRID_DISK_DISTANCES agrees with GRID_DISTANCE', () => {
  const disk = rows('GRID_DISK_DISTANCES', CELL, 3);
  const counts = [0, 0, 0, 0];
  for (const [cell, distance] of disk) {
    assert.ok(typeof distance === 'number');
    assert.equal(distance, call('GRID_DISTANCE', CELL, cell));
    counts[distance] = (counts[distance] ?? 0) + 1;
  }
  assert.deepEqual(counts, [1, 6, 12, 18]);
});

test('GRID_DISK_DISTANCES errors', () => {
  assertFails(
    'H3_GRID_DISK_DISTANCES: Argument was outside of acceptable range',
    'GRID_DISK_DISTANCES',
    CELL,
    -1,
  );
  assertFails(
    'H3_GRID_DISK_DISTANCES: the result has 120601 rows, more than the limit of 100000',
    'GRID_DISK_DISTANCES',
    CELL,
    200,
  );
});

test('GRID_RING', () => {
  assert.deepEqual(rows('GRID_RING', CELL, 1).flat().sort(), RING);
  assert.deepEqual(call('GRID_RING', CELL, 0), column(CELL));
  assert.equal(rows('GRID_RING', CELL, 2).length, 12);
  assert.equal(rows('GRID_RING', PENTAGON, 2).length, 10);
  assert.equal(call('GRID_RING', CELL, ''), '');
  assertFails(
    'H3_GRID_RING: Argument was outside of acceptable range',
    'GRID_RING',
    CELL,
    -1,
  );
  assertFails(
    'H3_GRID_RING: origin is not a valid H3 cell: "80fffffffffffff"',
    'GRID_RING',
    NOT_A_CELL,
    1,
  );
  assertFails(
    'H3_GRID_RING: the result has 120000 rows, more than the limit of 100000',
    'GRID_RING',
    CELL,
    20000,
  );
});

test('GRID_PATH_CELLS', () => {
  assert.deepEqual(
    call('GRID_PATH_CELLS', CELL, '89283082847ffff'),
    column(CELL, NEIGHBOR, '89283082847ffff'),
  );
  assert.deepEqual(call('GRID_PATH_CELLS', CELL, CELL), column(CELL));
  assert.equal(call('GRID_PATH_CELLS', '', CELL), '');
  assert.equal(call('GRID_PATH_CELLS', CELL, ''), '');
  assertFails(
    `H3_GRID_PATH_CELLS: ${RES_MISMATCH}`,
    'GRID_PATH_CELLS',
    CELL,
    COARSER,
  );
  assertFails(`H3_GRID_PATH_CELLS: ${FAILED}`, 'GRID_PATH_CELLS', CELL, FAR);
});

test('CELL_TO_LOCAL_IJ, CELL_TO_LOCAL_I and CELL_TO_LOCAL_J', () => {
  assert.deepEqual(call('CELL_TO_LOCAL_IJ', CELL, NEIGHBOR), [[1120, 617]]);
  assert.equal(call('CELL_TO_LOCAL_I', CELL, NEIGHBOR), 1120);
  assert.equal(call('CELL_TO_LOCAL_J', CELL, NEIGHBOR), 617);
  assert.deepEqual(
    call('CELL_TO_LOCAL_I', CELL, column(NEIGHBOR, '')),
    column(1120, ''),
  );
  assert.equal(call('CELL_TO_LOCAL_IJ', CELL, ''), '');
  for (const name of [
    'CELL_TO_LOCAL_IJ',
    'CELL_TO_LOCAL_I',
    'CELL_TO_LOCAL_J',
  ]) {
    assertFails(`H3_${name}: ${RES_MISMATCH}`, name, CELL, COARSER);
    assertFails(`H3_${name}: ${FAILED}`, name, CELL, FAR);
  }
});

test('LOCAL_IJ_TO_CELL', () => {
  assert.equal(call('LOCAL_IJ_TO_CELL', CELL, 1120, 617), NEIGHBOR);
  assert.equal(call('LOCAL_IJ_TO_CELL', CELL, '', 617), '');
  assert.deepEqual(
    call('LOCAL_IJ_TO_CELL', CELL, column(1120, 1120), column(617, '')),
    column(NEIGHBOR, ''),
  );
  assertFails(
    'H3_LOCAL_IJ_TO_CELL: origin is not a valid H3 cell: "80fffffffffffff"',
    'LOCAL_IJ_TO_CELL',
    NOT_A_CELL,
    0,
    0,
  );
  assertFails(
    `H3_LOCAL_IJ_TO_CELL: ${FAILED}`,
    'LOCAL_IJ_TO_CELL',
    CELL,
    1e9,
    0,
  );
  assertFails(
    'H3_LOCAL_IJ_TO_CELL: i must be a whole number',
    'LOCAL_IJ_TO_CELL',
    CELL,
    'x',
    0,
  );
});
