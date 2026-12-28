// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  definer,
  returns,
  type ArgsOf,
  type Argument,
  type Converted,
  type FunctionDef,
  type Param,
  type ParamType,
  type Result,
  type Shape,
  type Shapes,
} from '../core/definition.ts';
import { createRuntime } from '../core/runtime.ts';

// A small function table with a stand-in for h3-js, to test the runtime
// without the real functions.
const fakeH3 = {
  fail(): never {
    throw new Error('Cell argument was not valid (code: 5)');
  },
  failWithValue(): never {
    throw new Error('Child indexing digits invalid (code: 18, value: 16)');
  },
  failWithText(): never {
    throw 'not an Error';
  },
};
/** A parameter of a test function. */
function param<
  const T extends ParamType,
  const O extends { optional?: true; repeating?: true } = object,
>(name: string, type: T, options?: O) {
  return { name, type, description: 'A parameter.', ...options } as const;
}

/** A test function, which calls the stand-in for h3-js. */
function fn<const P extends readonly Param[], S extends Shape>(
  name: string,
  params: P,
  shape: S,
  impl: (h3: typeof fakeH3, ...args: ArgsOf<P>) => Shapes[S],
  size?: (h3: typeof fakeH3, ...args: ArgsOf<P>) => number,
): FunctionDef<typeof fakeH3> {
  return definer<typeof fakeH3>()({
    name,
    group: 'test',
    description: 'A test function.',
    params,
    returns: returns(shape, 'A result.'),
    impl,
    ...(size ? { size } : {}),
  });
}

/**
 * Declares one value but returns a column. `fn` and `define` do not allow
 * that, so the definition is written without them.
 */
const wrongShape: FunctionDef<typeof fakeH3> = {
  name: 'WRONG_SHAPE',
  group: 'test',
  description: 'A test function.',
  params: [param('n', 'int')],
  returns: returns('value', 'A result.'),
  impl: (_h3, n) => [String(n)],
};

const functions = [
  fn(
    'ADD',
    [
      param('a', 'number'),
      param('b', 'number'),
      param('c', 'number', { optional: true }),
    ],
    'value',
    (_h3, a, b, c = 0) => a + b + c,
  ),
  fn(
    'REPEAT',
    [param('text', 'text'), param('count', 'int')],
    'value',
    (_h3, text, count) => text.repeat(count),
  ),
  fn(
    'COUNT_TO',
    [param('n', 'int')],
    'column',
    (_h3, n) => Array.from({ length: n }, (_, i) => i + 1),
    (_h3, n) => n,
  ),
  fn('PAIRS', [param('n', 'int')], 'table', (_h3, n) =>
    Array.from({ length: n }, (_, i) => [i, i * i]),
  ),
  fn('OVER', [param('n', 'number')], 'value', (_h3, n) => 1 / n),
  fn('OVER_EACH', [param('n', 'number')], 'column', (_h3, n) => [1, 1 / n]),
  fn('OVER_PAIRS', [param('n', 'number')], 'table', (_h3, n) => [[1, 0 / n]]),
  fn('COUNT', [param('cells', 'cells')], 'value', (_h3, cells) => cells.length),
  fn(
    'SORT',
    [param('cells', 'cells'), param('limit', 'int', { optional: true })],
    'column',
    (_h3, cells, limit) => [...cells].sort().slice(0, limit),
  ),
  fn('FAIL_WITH_VALUE', [], 'value', (h3) => h3.failWithValue()),
  fn(
    'KINDS',
    [param('cell', 'cell'), param('edge', 'edge'), param('vertex', 'vertex')],
    'value',
    (_h3, cell, edge, vertex) => `${cell} ${edge} ${vertex}`,
  ),
  {
    ...fn('ABOUT', [param('n', 'int')], 'column', (_h3, n) =>
      Array.from({ length: n }, (_, i) => i),
    ),
    estimate: (_h3: typeof fakeH3, n: Converted) => Number(n) * 1.2,
  },
  fn(
    'SUM',
    [param('numbers', 'ints', { optional: true })],
    'value',
    (_h3, numbers) => numbers.reduce((a, b) => a + b, 0),
  ),
  fn(
    'JOIN',
    [
      param('separator', 'text'),
      param('number', 'ints', { optional: true, repeating: true }),
    ],
    'value',
    (_h3, separator, numbers) => numbers.join(separator),
  ),
  fn('FAIL_WITH_TEXT', [], 'value', (h3) => h3.failWithText()),
  fn('FAIL', [], 'value', (h3) => h3.fail()),
  wrongShape,
];
// Stands in for the checks of h3-js: an index is valid by its first digit.
const checks = {
  cell: (text: string) => text.startsWith('8'),
  edge: (text: string) => text.startsWith('1'),
  vertex: (text: string) => text.startsWith('2'),
};
const runtime = createRuntime(fakeH3, functions, checks, {
  prefix: 'T_',
  limits: { maxRows: 5, maxTextLength: 10 },
});
const call = (name: string, ...args: Argument[]): Result =>
  runtime.call(name, args);
const fails = (message: string, name: string, ...args: Argument[]): void =>
  assert.throws(() => call(name, ...args), { message });

test('single values', () => {
  assert.equal(call('ADD', 1, 2), 3);
  assert.equal(call('ADD', 1, 2, 3), 6);
});

test('a range of one cell is a single value', () => {
  assert.equal(call('ADD', [[1]], 2), 3);
});

test('a blank required argument gives a blank result', () => {
  assert.equal(call('ADD', '', 2), '');
  assert.equal(call('ADD', 1, null), '');
});

test('a blank optional argument is treated as omitted', () => {
  assert.equal(call('ADD', 1, 2, ''), 3);
  assert.equal(call('ADD', 1, 2, null), 3);
});

test('an omitted required argument is an error', () => {
  fails('T_ADD: b is required', 'ADD', 1);
  fails('T_ADD: a is required', 'ADD');
});

test('too many arguments is an error', () => {
  fails('T_ADD: takes at most 3 arguments, but was given 4', 'ADD', 1, 2, 3, 4);
  fails('T_FAIL: takes no arguments, but was given 1', 'FAIL', 1);
  fails(
    'T_COUNT_TO: takes at most 1 argument, but was given 2',
    'COUNT_TO',
    1,
    2,
  );
});

test('an argument of the wrong type is an error', () => {
  fails('T_ADD: a must be a number', 'ADD', '1', 2);
  fails('T_ADD: b must be a number', 'ADD', 1, true);
});

test('ranges give one result for each cell', () => {
  assert.deepEqual(call('ADD', [[1], [2], [3]], 10), [[11], [12], [13]]);
  assert.deepEqual(call('ADD', [[1], [2]], [[10], [20]]), [[11], [22]]);
  assert.deepEqual(
    call(
      'ADD',
      [
        [1, 2],
        [3, 4],
      ],
      1,
    ),
    [
      [2, 3],
      [4, 5],
    ],
  );
});

test('a blank cell in a range gives a blank result for that cell', () => {
  assert.deepEqual(call('ADD', [[1], [''], [3]], 1), [[2], [''], [4]]);
});

test('ranges of different sizes are an error', () => {
  fails(
    'T_ADD: ranges must be the same size',
    'ADD',
    [[1], [2]],
    [[1], [2], [3]],
  );
  fails('T_ADD: ranges must be the same size', 'ADD', [[1], [2]], [[1, 2]]);
});

test('an error in a range names the cell', () => {
  fails('T_ADD: row 2: a must be a number', 'ADD', [[1], ['x']], 1);
  fails(
    'T_ADD: row 1, column 2: a must be a number',
    'ADD',
    [
      [1, 'x'],
      [3, 4],
    ],
    1,
  );
});

test('a range with more rows than the limit is an error', () => {
  fails(
    'T_ADD: the result has 6 rows, more than the limit of 5',
    'ADD',
    [[1], [2], [3], [4], [5], [6]],
    1,
  );
});

test('a result that is not a finite number is an error', () => {
  assert.equal(call('OVER', 4), 0.25);
  assert.deepEqual(call('OVER_EACH', 4), [[1], [0.25]]);
  assert.deepEqual(call('OVER_PAIRS', 4), [[1, 0]]);
  for (const name of ['OVER', 'OVER_EACH', 'OVER_PAIRS']) {
    fails(`T_${name}: the result is not a number`, name, 0);
  }
});

test('text longer than a cell can hold is an error', () => {
  assert.equal(call('REPEAT', 'ab', 5), 'ababababab');
  fails(
    'T_REPEAT: the result has 12 characters, more than the limit of 10',
    'REPEAT',
    'ab',
    6,
  );
});

test('a column fills the rows below', () => {
  assert.deepEqual(call('COUNT_TO', 3), [[1], [2], [3]]);
});

test('a table fills the rows below and the columns across', () => {
  assert.deepEqual(call('PAIRS', 3), [
    [0, 0],
    [1, 1],
    [2, 4],
  ]);
});

test('an empty column or table is blank', () => {
  assert.equal(call('COUNT_TO', 0), '');
  assert.equal(call('PAIRS', 0), '');
});

test('a blank argument to a function that returns a column gives a blank result', () => {
  assert.equal(call('COUNT_TO', ''), '');
});

test('a function that returns a column does not take a range for a single value', () => {
  fails('T_COUNT_TO: n must be a single value, not a range', 'COUNT_TO', [
    [1],
    [2],
  ]);
  assert.deepEqual(call('COUNT_TO', [[2]]), [[1], [2]]);
});

test('a result that is too large is rejected before it is computed', () => {
  fails(
    'T_COUNT_TO: the result has 2000000000 rows, more than the limit of 5',
    'COUNT_TO',
    2e9,
  );
});

test('a result with too many rows is an error', () => {
  fails('T_PAIRS: the result has 6 rows, more than the limit of 5', 'PAIRS', 6);
});

test('a set of indexes is read from a range row by row, ignoring blanks', () => {
  assert.equal(
    call('COUNT', [
      ['8a', ''],
      ['8b', '8c'],
    ]),
    3,
  );
  assert.deepEqual(call('SORT', [['8C'], [''], ['8a']]), [['8a'], ['8c']]);
  assert.deepEqual(call('SORT', [['8c'], ['8a']], 1), [['8a']]);
});

test('a set of indexes can be one index', () => {
  assert.equal(call('COUNT', '8a'), 1);
  assert.equal(call('COUNT', [['8a', '', '8b']]), 2);
});

test('an empty required set gives a blank result', () => {
  assert.equal(call('COUNT', ''), '');
  assert.equal(call('COUNT', [['', '']]), '');
});

test('a set of indexes checks each index', () => {
  fails('T_COUNT: cells is not a valid H3 cell: "x"', 'COUNT', [['8a'], ['x']]);
  fails('T_COUNT: cells is not a valid H3 cell: "1a"', 'COUNT', [['1a']]);
  fails('T_COUNT: cells is required', 'COUNT');
});

test('an error from H3 is reported without its code', () => {
  fails('T_FAIL: Cell argument was not valid', 'FAIL');
  fails('T_FAIL_WITH_VALUE: Child indexing digits invalid', 'FAIL_WITH_VALUE');
});

test('an unknown function is an error', () => {
  fails('T_NOPE: no such function', 'NOPE');
});

test('a set of whole numbers is read from a range', () => {
  assert.equal(call('SUM', [[1, 2, '', 3]]), 6);
  assert.equal(call('SUM', 4), 4);
  fails('T_SUM: numbers must be a whole number', 'SUM', [[1, 1.5]]);
});

test('an omitted optional set is empty', () => {
  assert.equal(call('SUM'), 0);
  assert.equal(call('SUM', ''), 0);
});

test('a repeating parameter takes all the remaining arguments', () => {
  assert.equal(call('JOIN', '-'), '');
  assert.equal(call('JOIN', '-', 1), '1');
  assert.equal(call('JOIN', '-', 1, 2, 3), '1-2-3');
  assert.equal(call('JOIN', '-', [[1, 2, 3]]), '1-2-3');
  assert.equal(call('JOIN', '-', 1, [[2], [3]], 4), '1-2-3-4');
  // A range is read row by row.
  assert.equal(
    call(
      'JOIN',
      '-',
      [
        [1, 2],
        [3, 4],
      ],
      5,
    ),
    '1-2-3-4-5',
  );
});

test('a repeating parameter ignores blanks and checks each value', () => {
  assert.equal(call('JOIN', '-', 1, '', [[2, '', 3]], null), '1-2-3');
  fails('T_JOIN: number must be a whole number', 'JOIN', '-', 1, 'x');
  fails('T_JOIN: number must be a whole number', 'JOIN', '-', 1, [[2, 1.5]]);
  // The other arguments are still single values.
  fails('T_JOIN: separator must be a single value, not a range', 'JOIN', [
    ['-', '+'],
  ]);
  assert.equal(call('JOIN', '', 1, 2), '');
});

test('a result of the wrong shape is an error', () => {
  // For each cell of a range, the result has to be one value.
  fails(
    'T_WRONG_SHAPE: row 1: internal error: the result is not a single value',
    'WRONG_SHAPE',
    [[1], [2]],
  );
});

test('an index must be valid, and of the kind the parameter takes', () => {
  assert.equal(call('KINDS', ' 08A ', '1B', '2c'), '8a 1b 2c');
  fails(
    'T_KINDS: cell is not a valid H3 cell: "1b"',
    'KINDS',
    '1b',
    '1b',
    '2c',
  );
  fails(
    'T_KINDS: edge is not a valid H3 directed edge: "8a"',
    'KINDS',
    '8a',
    '8a',
    '2c',
  );
  fails(
    'T_KINDS: vertex is not a valid H3 vertex: "8a"',
    'KINDS',
    '8a',
    '1b',
    '8a',
  );
  fails(
    'T_KINDS: edge must be an H3 directed edge as text, such as "115283473fffffff"',
    'KINDS',
    '8a',
    1,
    '2c',
  );
  fails(
    'T_KINDS: vertex must be an H3 vertex as text, such as "22528340bfffffff"',
    'KINDS',
    '8a',
    '1b',
    2,
  );
});

test('a result estimated at well over the limit is refused first', () => {
  // The limit is 5 rows, and an estimate can be half as much again.
  assert.deepEqual(call('ABOUT', 2), [[0], [1]]);
  fails('T_ABOUT: the result has 6 rows, more than the limit of 5', 'ABOUT', 6);
  fails(
    'T_ABOUT: the result has about 8.4 rows, more than the limit of 5',
    'ABOUT',
    7,
  );
});

test('a range of more rows than the limit is refused by its size', () => {
  const rows = Array.from({ length: 200000 }, () => [1]);
  fails(
    'T_ADD: the result has 200000 rows, more than the limit of 5',
    'ADD',
    rows,
    1,
  );
});

test('a thrown value that is not an Error is still reported', () => {
  fails('T_FAIL_WITH_TEXT: not an Error', 'FAIL_WITH_TEXT');
});

test('the default prefix in messages is H3_', () => {
  assert.throws(() => createRuntime(fakeH3, functions, checks).call('NOPE'), {
    message: 'H3_NOPE: no such function',
  });
});

test('an empty range gives an empty result, and ranges of different sizes are an error', () => {
  assert.deepEqual(call('ADD', [], 1), []);
  assert.deepEqual(call('ADD', [[], []], 1), [[], []]);
  fails('T_ADD: ranges must be the same size', 'ADD', [[1, 2], [3]], 1);
});
