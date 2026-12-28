// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Argument } from '../core/index.ts';
import { evaluateFormula, showResult, type Call } from './formula.ts';

// The formula evaluator is itself only used by the tests of the
// documentation, so it is tested with a function that returns what it is
// called with.

const echo: Call = (name, args) => [
  [name, ...args.map((arg) => JSON.stringify(arg))],
];
const evaluate = (formula: string): Argument => evaluateFormula(formula, echo);

test('values', () => {
  assert.deepEqual(evaluate('=F(1, -2.5, 1e3, "a", TRUE, FALSE)'), [
    ['F', '1', '-2.5', '1000', '"a"', 'true', 'false'],
  ]);
  assert.deepEqual(evaluate('=F()'), [['F']]);
  assert.deepEqual(evaluate('=F("say ""hi"", you")'), [
    ['F', '"say \\"hi\\", you"'],
  ]);
  assert.equal(evaluate('="a"'), 'a');
});

test('ranges', () => {
  assert.deepEqual(evaluate('=F({1, 2; 3, 4}, {"a"; "b"})'), [
    ['F', '[[1,2],[3,4]]', '[["a"],["b"]]'],
  ]);
});

test('a call as an argument', () => {
  assert.deepEqual(evaluate('=F(G(1), 2)'), [['F', '[["G","1"]]', '2']]);
});

test('formulas that cannot be read', () => {
  assert.throws(() => evaluate('F(1)'), /Expected = in the formula/);
  assert.throws(() => evaluate('=F(1'), /Expected/);
  assert.throws(() => evaluate('=F(1) 2'), /Unexpected text after the formula/);
  assert.throws(() => evaluate('=F(1 # 2)'), /Cannot read the formula at/);
  assert.throws(() => evaluate('=F(,)'), /Unexpected , in the formula/);
});

test('results as the documentation shows them', () => {
  assert.deepEqual(showResult('a'), ['a']);
  assert.deepEqual(showResult(1.5), ['1.5']);
  assert.deepEqual(showResult(true), ['TRUE']);
  assert.deepEqual(showResult(''), []);
  assert.deepEqual(showResult([['a'], ['b']]), ['a', 'b']);
  assert.deepEqual(showResult([[1, false]]), ['1 | FALSE']);
});
