// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, assertFails, call, column, rows } from './helpers.ts';

const PENTAGON = '8009fffffffffff';
const CHILDREN = [
  '8a28308280c7fff',
  '8a28308280cffff',
  '8a28308280d7fff',
  '8a28308280dffff',
  '8a28308280e7fff',
  '8a28308280effff',
  '8a28308280f7fff',
];
const RES_DOMAIN = 'Resolution argument was outside of acceptable range';
const RES_MISMATCH = 'Cell arguments had incompatible resolutions';

test('CELL_TO_PARENT', () => {
  assert.equal(call('CELL_TO_PARENT', CELL, 3), '832830fffffffff');
  assert.equal(call('CELL_TO_PARENT', CELL), '8828308281fffff');
  assert.equal(call('CELL_TO_PARENT', CELL, ''), '8828308281fffff');
  assert.equal(call('CELL_TO_PARENT', CELL, 9), CELL);
  assert.equal(call('CELL_TO_PARENT', ''), '');
  assert.deepEqual(
    call('CELL_TO_PARENT', column(CELL, '', CELL), column(3, 3, 4)),
    column('832830fffffffff', '', '8428309ffffffff'),
  );
});

test('CELL_TO_PARENT errors', () => {
  assertFails(`H3_CELL_TO_PARENT: ${RES_MISMATCH}`, 'CELL_TO_PARENT', CELL, 10);
  // A resolution 0 cell has no parent.
  assertFails(`H3_CELL_TO_PARENT: ${RES_DOMAIN}`, 'CELL_TO_PARENT', PENTAGON);
  assertFails(
    'H3_CELL_TO_PARENT: res must be a whole number',
    'CELL_TO_PARENT',
    CELL,
    'x',
  );
});

test('CELL_TO_CENTER_CHILD', () => {
  assert.equal(call('CELL_TO_CENTER_CHILD', CELL, 12), '8c28308280c01ff');
  assert.equal(call('CELL_TO_CENTER_CHILD', CELL), '8a28308280c7fff');
  assertFails(
    `H3_CELL_TO_CENTER_CHILD: ${RES_DOMAIN}`,
    'CELL_TO_CENTER_CHILD',
    CELL,
    8,
  );
  // A resolution 15 cell has no children.
  assertFails(
    `H3_CELL_TO_CENTER_CHILD: ${RES_DOMAIN}`,
    'CELL_TO_CENTER_CHILD',
    call('LATLNG_TO_CELL', 0, 0, 15),
  );
});

test('CELL_TO_CHILDREN_SIZE', () => {
  assert.equal(call('CELL_TO_CHILDREN_SIZE', CELL, 12), 343);
  assert.equal(call('CELL_TO_CHILDREN_SIZE', CELL), 7);
  assert.equal(call('CELL_TO_CHILDREN_SIZE', PENTAGON, 2), 41);
  assertFails(
    `H3_CELL_TO_CHILDREN_SIZE: ${RES_DOMAIN}`,
    'CELL_TO_CHILDREN_SIZE',
    CELL,
    8,
  );
});

test('CELL_TO_CHILD_POS and CHILD_POS_TO_CELL', () => {
  assert.equal(call('CELL_TO_CHILD_POS', CELL, 7), 3);
  assert.equal(
    call('CELL_TO_CHILD_POS', call('CELL_TO_CENTER_CHILD', CELL, 12), 9),
    0,
  );
  assert.equal(call('CHILD_POS_TO_CELL', 3, '872830828ffffff', 9), CELL);
  assert.equal(call('CHILD_POS_TO_CELL', '', '872830828ffffff', 9), '');
  assertFails(
    `H3_CELL_TO_CHILD_POS: ${RES_MISMATCH}`,
    'CELL_TO_CHILD_POS',
    CELL,
    10,
  );
  assertFails(
    'H3_CHILD_POS_TO_CELL: Argument was outside of acceptable range',
    'CHILD_POS_TO_CELL',
    49,
    '872830828ffffff',
    9,
  );
  assertFails(
    'H3_CHILD_POS_TO_CELL: pos must be a whole number',
    'CHILD_POS_TO_CELL',
    1.5,
    '872830828ffffff',
    9,
  );
});

test('CELL_TO_CHILDREN', () => {
  assert.deepEqual(call('CELL_TO_CHILDREN', CELL, 10), column(...CHILDREN));
  assert.deepEqual(call('CELL_TO_CHILDREN', CELL), column(...CHILDREN));
  assert.deepEqual(call('CELL_TO_CHILDREN', CELL, 9), column(CELL));
  assert.equal(rows('CELL_TO_CHILDREN', CELL, 11).length, 49);
  assert.equal(rows('CELL_TO_CHILDREN', PENTAGON).length, 6);
  assert.equal(
    rows('CELL_TO_CHILDREN', PENTAGON, 4).length,
    call('CELL_TO_CHILDREN_SIZE', PENTAGON, 4),
  );
  assert.equal(call('CELL_TO_CHILDREN', ''), '');
});

test('CELL_TO_CHILDREN returns children in the order of CELL_TO_CHILD_POS', () => {
  const children = call('CELL_TO_CHILDREN', CELL);
  assert.deepEqual(
    call('CELL_TO_CHILD_POS', children, 9),
    column(0, 1, 2, 3, 4, 5, 6),
  );
});

test('CELL_TO_CHILDREN errors', () => {
  assertFails(
    `H3_CELL_TO_CHILDREN: ${RES_DOMAIN}`,
    'CELL_TO_CHILDREN',
    CELL,
    8,
  );
  assertFails(
    `H3_CELL_TO_CHILDREN: ${RES_DOMAIN}`,
    'CELL_TO_CHILDREN',
    CELL,
    16,
  );
  assertFails(
    'H3_CELL_TO_CHILDREN: the result has 3956301258286 rows, more than the limit of 100000',
    'CELL_TO_CHILDREN',
    PENTAGON,
    15,
  );
});

test('COMPACT_CELLS', () => {
  assert.deepEqual(
    call('COMPACT_CELLS', call('CELL_TO_CHILDREN', CELL, 11)),
    column(CELL),
  );
  // Nothing to compact.
  assert.deepEqual(
    call('COMPACT_CELLS', column(CELL, '8928308280bffff')),
    column(CELL, '8928308280bffff'),
  );
  // Seven children and one cell that is not their sibling.
  assert.deepEqual(
    rows('COMPACT_CELLS', column(...CHILDREN, '8a283082808ffff'))
      .flat()
      .sort(),
    ['8928308280fffff', '8a283082808ffff'],
  );
  assert.deepEqual(call('COMPACT_CELLS', '8928308280FFFFF'), column(CELL));
  assert.equal(call('COMPACT_CELLS', ''), '');
  assert.equal(call('COMPACT_CELLS', column('', '')), '');
  assertFails(
    'H3_COMPACT_CELLS: cells is not a valid H3 cell: "x"',
    'COMPACT_CELLS',
    column(CELL, 'x'),
  );
});

test('UNCOMPACT_CELLS', () => {
  assert.deepEqual(call('UNCOMPACT_CELLS', CELL, 10), column(...CHILDREN));
  assert.deepEqual(call('UNCOMPACT_CELLS', CELL, 9), column(CELL));
  assert.equal(
    rows('UNCOMPACT_CELLS', column(CELL, '8a283082808ffff'), 11).length,
    56,
  );
  assert.equal(call('UNCOMPACT_CELLS', '', 9), '');
  assert.equal(call('UNCOMPACT_CELLS', CELL, ''), '');
});

test('UNCOMPACT_CELLS undoes COMPACT_CELLS', () => {
  const disk = rows('GRID_DISK', CELL, 5);
  const compacted = rows('COMPACT_CELLS', disk);
  assert.ok(compacted.length < disk.length);
  assert.deepEqual(
    rows('UNCOMPACT_CELLS', compacted, 9).flat().sort(),
    disk.flat().sort(),
  );
});

test('UNCOMPACT_CELLS errors', () => {
  assertFails(
    `H3_UNCOMPACT_CELLS: ${RES_MISMATCH}`,
    'UNCOMPACT_CELLS',
    CELL,
    8,
  );
  assertFails(
    'H3_UNCOMPACT_CELLS: the result has 3956301258286 rows, more than the limit of 100000',
    'UNCOMPACT_CELLS',
    PENTAGON,
    15,
  );
  assertFails(
    'H3_UNCOMPACT_CELLS: res must be a single value, not a range',
    'UNCOMPACT_CELLS',
    CELL,
    column(9, 10),
  );
});

test('COMPACT_CELLS counts each distinct child once', () => {
  const child = '8a28308280c7fff';
  const repeated = column(child.toUpperCase(), ...Array<string>(6).fill(child));
  assert.deepEqual(call('COMPACT_CELLS', repeated), column(child));
  assert.deepEqual(
    call('COMPACT_CELLS', column(...CHILDREN, child)),
    column(CELL),
  );
});

test('a required blank takes precedence over invalid values in sets and scalars', () => {
  assert.equal(call('UNCOMPACT_CELLS', column('bad', CELL), ''), '');
  assert.equal(call('UNCOMPACT_CELLS', column('', ''), 16), '');
  assert.equal(call('CELL_TO_CHILDREN', '', 'bad'), '');
});
