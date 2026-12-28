// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { functions } from '../core/index.ts';
import type { Argument, IndexType, ParamType } from '../core/definition.ts';
import { CELL, assertFails, call, column } from './helpers.ts';

// H3 does not check most indexes, so every function must refuse an index
// that is not valid or is the wrong kind.

const EDGE = '16928308280fffff';
const VERTEX = '229283082803ffff';

/** An argument that each type of parameter accepts. */
const VALID: Record<ParamType, Argument> = {
  cell: CELL,
  edge: EDGE,
  vertex: VERTEX,
  res: 9,
  int: 0,
  whole: 0,
  number: 0,
  text: 'x',
  any: 'x',
  cells: CELL,
  ints: 0,
};

const KINDS: Record<IndexType, string> = {
  cell: 'cell',
  edge: 'directed edge',
  vertex: 'vertex',
};

/** Text that is not a valid index of each kind. */
const NOT: Record<IndexType, string[]> = {
  cell: [
    // A cell without its last digit, without its first, and with a wrong one.
    '8928308280ffff',
    '928308280fffff',
    '8928308280ffffe',
    // Hexadecimal text that is not an index.
    'c',
    '0',
    EDGE,
    VERTEX,
  ],
  edge: ['16928308280ffff', CELL, VERTEX],
  vertex: ['229283082803fff', CELL, EDGE],
};

const KIND_OF: Partial<Record<ParamType, IndexType>> = {
  cell: 'cell',
  edge: 'edge',
  vertex: 'vertex',
  cells: 'cell',
};

for (const def of functions) {
  def.params.forEach((param, i) => {
    const kind = KIND_OF[param.type];
    if (!kind) {
      return;
    }
    test(`${def.name} refuses a ${param.name} that is not a ${KINDS[kind]}`, () => {
      for (const index of NOT[kind]) {
        const args = def.params.map((each) => VALID[each.type]);
        args[i] = index;
        assertFails(
          `H3_${def.name}: ${param.name} is not a valid H3 ${KINDS[kind]}: "${index}"`,
          def.name,
          ...args,
        );
      }
    });
  });
}

test('a call that fails does not break the next call', () => {
  // h3-js 4.5.0 overwrites its own memory when it is given these.
  for (const index of ['c', 'a', '1', EDGE]) {
    assert.throws(() => call('UNCOMPACT_CELLS', column(CELL, index), 10));
    assert.equal(call('CELL_TO_LAT', CELL), 37.77670234943569);
    assert.equal(call('LATLNG_TO_CELL', 37.7759, -122.418, 9), CELL);
  }
});
