// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Value, ValueType } from '../core/definition.ts';
import { convert, isBlank } from '../core/types.ts';

const checks = {
  cell: (text: string) => text === '8928308280fffff',
  edge: (text: string) => text === '115283473fffffff',
  vertex: (text: string) => text === '22528340bfffffff',
};
const as = (type: ValueType, value: Value): Value =>
  convert({ name: 'x', type, description: 'A value.' }, type, value, checks);
const fails = (message: string, type: ValueType, value: Value): void =>
  assert.throws(() => as(type, value), { message });

test('blank', () => {
  assert.equal(isBlank(''), true);
  assert.equal(isBlank(null), true);
  assert.equal(isBlank(0), false);
  assert.equal(isBlank(false), false);
});

test('cell', () => {
  assert.equal(as('cell', '8928308280fffff'), '8928308280fffff');
  assert.equal(as('cell', ' 8928308280FFFFF '), '8928308280fffff');
  assert.equal(as('cell', '08928308280fffff'), '8928308280fffff');
  fails(
    'x must be an H3 cell as text, such as "8928308280fffff"',
    'cell',
    617700169958293503,
  );
  fails('x is not a valid H3 cell: "hello"', 'cell', 'hello');
  fails('x is not a valid H3 cell: "0"', 'cell', '0');
  // The last digit is missing.
  fails('x is not a valid H3 cell: "8928308280ffff"', 'cell', '8928308280ffff');
  fails(
    'x is not a valid H3 cell: "115283473fffffff"',
    'cell',
    '115283473fffffff',
  );
});

test('edge and vertex', () => {
  assert.equal(as('edge', '115283473FFFFFFF'), '115283473fffffff');
  assert.equal(as('vertex', '22528340bfffffff'), '22528340bfffffff');
  fails(
    'x is not a valid H3 directed edge: "8928308280fffff"',
    'edge',
    '8928308280fffff',
  );
  fails(
    'x is not a valid H3 vertex: "8928308280fffff"',
    'vertex',
    '8928308280fffff',
  );
});

test('res', () => {
  assert.equal(as('res', 0), 0);
  assert.equal(as('res', 15), 15);
  fails('x must be a whole number', 'res', 1.5);
  fails('x must be a whole number', 'res', '9');
  fails('Resolution argument was outside of acceptable range', 'res', 16);
  fails('Resolution argument was outside of acceptable range', 'res', -1);
});

test('int', () => {
  assert.equal(as('int', -3), -3);
  fails('x must be a whole number', 'int', 0.5);
  fails('x must be a whole number', 'int', true);
  assert.equal(as('int', 2147483647), 2147483647);
  fails('x is out of range: 2147483648', 'int', 2147483648);
  fails('x is out of range: -4294967296', 'int', -4294967296);
});

test('whole', () => {
  assert.equal(as('whole', 4747561509942), 4747561509942);
  fails('x must be a whole number', 'whole', 0.5);
});

test('number', () => {
  assert.equal(as('number', 1.5), 1.5);
  fails('x must be a number', 'number', '1.5');
  fails('x must be a number', 'number', NaN);
  fails('x must be a number', 'number', Infinity);
  fails('x must be a number', 'number', true);
});

test('text', () => {
  assert.equal(as('text', 'km'), 'km');
  fails('x must be text', 'text', 1);
});

test('any', () => {
  assert.equal(as('any', 1), 1);
  assert.equal(as('any', 'a'), 'a');
});
