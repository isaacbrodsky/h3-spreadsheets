// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Value, ValueType } from '../core/definition.ts';
import { convert, isBlank } from '../core/types.ts';

const as = (type: ValueType, value: Value): Value =>
  convert({ name: 'x', type, description: 'A value.' }, type, value);
const fails = (message: string, type: ValueType, value: Value): void =>
  assert.throws(() => as(type, value), { message });

test('blank', () => {
  assert.equal(isBlank(''), true);
  assert.equal(isBlank(null), true);
  assert.equal(isBlank(0), false);
  assert.equal(isBlank(false), false);
});

test('index', () => {
  assert.equal(as('index', '8928308280fffff'), '8928308280fffff');
  assert.equal(as('index', ' 8928308280FFFFF '), '8928308280fffff');
  assert.equal(as('index', '08928308280fffff'), '8928308280fffff');
  assert.equal(as('index', '0'), '0');
  fails(
    'x must be an H3 index as text, such as "8928308280fffff"',
    'index',
    617700169958293503,
  );
  fails('x is not an H3 index: "hello"', 'index', 'hello');
  fails(
    'x is not an H3 index: "8928308280fffffff"',
    'index',
    '8928308280fffffff',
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
