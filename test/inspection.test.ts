// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, assertFails, call, column, number, rows } from './helpers.ts';

const PENTAGON = '8009fffffffffff';
const EDGE = '16928308280fffff';
const VERTEX = '229283082803ffff';
// Has the form of a cell, but its base cell number is not one.
const NOT_A_CELL = '80fffffffffffff';

test('GET_RESOLUTION', () => {
  assert.equal(call('GET_RESOLUTION', CELL), 9);
  assert.equal(call('GET_RESOLUTION', PENTAGON), 0);
  assert.equal(call('GET_RESOLUTION', ''), '');
  assert.deepEqual(
    call('GET_RESOLUTION', column(CELL, PENTAGON)),
    column(9, 0),
  );
  assertFails(
    'H3_GET_RESOLUTION: cell is not a valid H3 cell: "16928308280fffff"',
    'GET_RESOLUTION',
    EDGE,
  );
});

test('GET_BASE_CELL_NUMBER', () => {
  assert.equal(call('GET_BASE_CELL_NUMBER', CELL), 20);
  assert.equal(call('GET_BASE_CELL_NUMBER', PENTAGON), 4);
});

test('GET_INDEX_DIGIT', () => {
  assert.equal(call('GET_INDEX_DIGIT', CELL, 2), 6);
  // Beyond the resolution of the cell, the digit is 7.
  assert.equal(call('GET_INDEX_DIGIT', CELL, 10), 7);
  assert.equal(call('GET_INDEX_DIGIT', '', 2), '');
  assert.equal(call('GET_INDEX_DIGIT', CELL, ''), '');
  for (const res of [0, 16]) {
    assertFails(
      'H3_GET_INDEX_DIGIT: Resolution argument was outside of acceptable range',
      'GET_INDEX_DIGIT',
      CELL,
      res,
    );
  }
  assertFails(
    'H3_GET_INDEX_DIGIT: res must be a whole number',
    'GET_INDEX_DIGIT',
    CELL,
    'x',
  );
});

test('CONSTRUCT_CELL', () => {
  assert.equal(call('CONSTRUCT_CELL', 4), PENTAGON);
  assert.equal(call('CONSTRUCT_CELL', 4, ''), PENTAGON);
  assert.equal(call('CONSTRUCT_CELL', 20, 0), '81283ffffffffff');
  // The digits can each be an argument, as the arguments of SUM are.
  assert.equal(call('CONSTRUCT_CELL', 20, 0, 6, 0), '832830fffffffff');
  // Or a range, across or down.
  assert.equal(call('CONSTRUCT_CELL', 20, [[0, 6, 0]]), '832830fffffffff');
  assert.equal(call('CONSTRUCT_CELL', 20, column(0, 6, 0)), '832830fffffffff');
  // Or both.
  assert.equal(call('CONSTRUCT_CELL', 20, 0, [[6, 0]]), '832830fffffffff');
  assert.equal(call('CONSTRUCT_CELL', 20, [[0, 6]], 0), '832830fffffffff');
  // Blank cells are left out.
  assert.equal(
    call('CONSTRUCT_CELL', 20, 0, '', [[6, '', 0]]),
    '832830fffffffff',
  );
  assert.equal(call('CONSTRUCT_CELL', ''), '');
  assert.equal(call('CONSTRUCT_CELL', '', 0, 6, 0), '');
});

test('CONSTRUCT_CELL from the digits of a cell', () => {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((res) =>
    number('GET_INDEX_DIGIT', CELL, res),
  );
  const baseCell = number('GET_BASE_CELL_NUMBER', CELL);
  assert.equal(call('CONSTRUCT_CELL', baseCell, [digits]), CELL);
  assert.equal(call('CONSTRUCT_CELL', baseCell, ...digits), CELL);
});

test('CONSTRUCT_CELL errors', () => {
  assertFails(
    'H3_CONSTRUCT_CELL: Base cell number was outside of acceptable range',
    'CONSTRUCT_CELL',
    122,
  );
  assertFails(
    'H3_CONSTRUCT_CELL: Child indexing digits invalid',
    'CONSTRUCT_CELL',
    0,
    7,
  );
  // A pentagon has no child with the digit 1.
  assertFails(
    'H3_CONSTRUCT_CELL: Child indexing digits refer to a deleted subsequence',
    'CONSTRUCT_CELL',
    4,
    1,
  );
  // More digits than there are resolutions.
  assertFails(
    'H3_CONSTRUCT_CELL: Child indexing digits invalid',
    'CONSTRUCT_CELL',
    0,
    [Array(16).fill(1)],
  );
  assertFails(
    'H3_CONSTRUCT_CELL: digit must be a whole number',
    'CONSTRUCT_CELL',
    0,
    [[1, 'x']],
  );
  assertFails(
    'H3_CONSTRUCT_CELL: digit must be a whole number',
    'CONSTRUCT_CELL',
    0,
    1,
    2.5,
  );
  assertFails(
    'H3_CONSTRUCT_CELL: Child indexing digits invalid',
    'CONSTRUCT_CELL',
    0,
    ...Array(16).fill(1),
  );
  assertFails(
    'H3_CONSTRUCT_CELL: base_cell must be a single value, not a range',
    'CONSTRUCT_CELL',
    [[0, 1]],
    1,
  );
});

test('IS_VALID_CELL', () => {
  assert.equal(call('IS_VALID_CELL', CELL), true);
  // Upper case, spaces and leading zeros are accepted, as in other functions.
  for (const text of [
    '8928308280FFFFF',
    ' 8928308280fffff ',
    '08928308280fffff',
  ]) {
    assert.equal(call('IS_VALID_CELL', text), true);
    assert.equal(call('IS_VALID_INDEX', text), true);
  }
  assert.equal(call('IS_VALID_CELL', '8928308280fffffzz'), false);
  assert.equal(call('IS_VALID_CELL', EDGE), false);
  assert.equal(call('IS_VALID_CELL', NOT_A_CELL), false);
  assert.equal(call('IS_VALID_CELL', 'not a cell'), false);
  assert.equal(call('IS_VALID_CELL', 0), false);
  assert.equal(call('IS_VALID_CELL', true), false);
  assert.equal(call('IS_VALID_CELL', ''), '');
  assert.deepEqual(
    call('IS_VALID_CELL', column(CELL, 5, '')),
    column(true, false, ''),
  );
});

test('IS_VALID_INDEX', () => {
  assert.equal(call('IS_VALID_INDEX', CELL), true);
  assert.equal(call('IS_VALID_INDEX', EDGE), true);
  assert.equal(call('IS_VALID_INDEX', VERTEX), true);
  assert.equal(call('IS_VALID_INDEX', NOT_A_CELL), false);
  assert.equal(call('IS_VALID_INDEX', 'not an index'), false);
  assert.equal(call('IS_VALID_INDEX', 0), false);
  assert.equal(call('IS_VALID_INDEX', ''), '');
});

test('IS_RES_CLASS_III', () => {
  assert.equal(call('IS_RES_CLASS_III', CELL), true);
  assert.equal(call('IS_RES_CLASS_III', '8828308281fffff'), false);
});

test('IS_PENTAGON', () => {
  assert.equal(call('IS_PENTAGON', CELL), false);
  assert.equal(call('IS_PENTAGON', PENTAGON), true);
});

test('GET_ICOSAHEDRON_FACES', () => {
  assert.deepEqual(call('GET_ICOSAHEDRON_FACES', CELL), column(7));
  assert.deepEqual(
    rows('GET_ICOSAHEDRON_FACES', PENTAGON).flat().sort(),
    [0, 1, 2, 3, 4],
  );
  assert.equal(call('GET_ICOSAHEDRON_FACES', ''), '');
  assertFails(
    'H3_GET_ICOSAHEDRON_FACES: cell is not a valid H3 cell: "80fffffffffffff"',
    'GET_ICOSAHEDRON_FACES',
    NOT_A_CELL,
  );
});
