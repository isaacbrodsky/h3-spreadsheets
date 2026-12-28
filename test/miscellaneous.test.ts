// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { H3_VERSION } from '../functions/miscellaneous.ts';
import { assertFails, call, column, rows } from './helpers.ts';

const RES_DOMAIN = 'Resolution argument was outside of acceptable range';

test('GET_NUM_CELLS', () => {
  assert.equal(call('GET_NUM_CELLS', 0), 122);
  assert.equal(call('GET_NUM_CELLS', 15), 569707381193162);
  assert.equal(call('GET_NUM_CELLS', ''), '');
  assert.deepEqual(
    call('GET_NUM_CELLS', column(0, 1, 2)),
    column(122, 842, 5882),
  );
  assertFails(`H3_GET_NUM_CELLS: ${RES_DOMAIN}`, 'GET_NUM_CELLS', 16);
  assertFails(
    'H3_GET_NUM_CELLS: res must be a whole number',
    'GET_NUM_CELLS',
    'x',
  );
});

test('GET_RES0_CELLS', () => {
  const cells = rows('GET_RES0_CELLS').flat();
  assert.equal(cells.length, 122);
  assert.equal(cells[0], '8001fffffffffff');
  assert.equal(cells[121], '80f3fffffffffff');
  assert.equal(new Set(cells).size, 122);
  assert.equal(cells.filter((cell) => call('IS_PENTAGON', cell)).length, 12);
  assertFails(
    'H3_GET_RES0_CELLS: takes no arguments, but was given 1',
    'GET_RES0_CELLS',
    1,
  );
});

test('GET_PENTAGONS', () => {
  assert.deepEqual(
    call('GET_PENTAGONS', 1),
    column(
      '81083ffffffffff',
      '811c3ffffffffff',
      '81303ffffffffff',
      '814c3ffffffffff',
      '81623ffffffffff',
      '81743ffffffffff',
      '817e3ffffffffff',
      '81903ffffffffff',
      '81a63ffffffffff',
      '81c23ffffffffff',
      '81d63ffffffffff',
      '81ea3ffffffffff',
    ),
  );
  const pentagons = rows('GET_PENTAGONS', 15);
  assert.equal(pentagons.length, 12);
  for (const [cell] of pentagons) {
    assert.equal(call('IS_PENTAGON', cell), true);
    assert.equal(call('GET_RESOLUTION', cell), 15);
  }
  assert.equal(call('GET_PENTAGONS', ''), '');
  assertFails(`H3_GET_PENTAGONS: ${RES_DOMAIN}`, 'GET_PENTAGONS', 16);
  assertFails('H3_GET_PENTAGONS: res is required', 'GET_PENTAGONS');
});

test('DEGS_TO_RADS and RADS_TO_DEGS', () => {
  assert.equal(call('DEGS_TO_RADS', 180), Math.PI);
  assert.equal(call('RADS_TO_DEGS', Math.PI), 180);
  assert.equal(call('DEGS_TO_RADS', ''), '');
  assertFails(
    'H3_RADS_TO_DEGS: the result is not a number',
    'RADS_TO_DEGS',
    1e308,
  );
  assert.equal(call('RADS_TO_DEGS', ''), '');
  assert.deepEqual(call('RADS_TO_DEGS', column(0, Math.PI)), column(0, 180));
  assertFails('H3_DEGS_TO_RADS: degrees must be a number', 'DEGS_TO_RADS', 'x');
  assertFails('H3_RADS_TO_DEGS: radians must be a number', 'RADS_TO_DEGS', 'x');
});

test('VERSION is the version of H3 that h3-js is built from', () => {
  const version = readFileSync(
    new URL('../node_modules/h3-js/H3_VERSION', import.meta.url),
    'utf8',
  ).trim();
  assert.equal(call('VERSION'), version);
  assert.equal(H3_VERSION, version);
  assert.match(version, /^\d+\.\d+\.\d+$/);
});
