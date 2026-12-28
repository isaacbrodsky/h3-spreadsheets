// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { functions } from '../core/index.ts';
import { SET_TYPES } from '../core/definition.ts';
import { VALUE_TYPES } from '../core/types.ts';

// Checks that every definition in the function table is complete. The
// builds for Google Sheets and Excel generate code and help text from it.

const PARAM_TYPES = [...VALUE_TYPES, ...Object.keys(SET_TYPES)];
const SHAPES = ['value', 'column', 'table'];
const sentence = /^[A-Z].*\.$/;

test('function names are unique', () => {
  const names = functions.map((def) => def.name);
  assert.deepEqual(names, [...new Set(names)]);
});

for (const def of functions) {
  test(`${def.name} has a valid definition`, () => {
    assert.match(def.name, /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/);
    assert.match(def.group, /^[a-z-]+$/);
    assert.match(def.description, sentence);
    assert.ok(SHAPES.includes(def.returns.shape));
    assert.match(def.returns.description, sentence);
    assert.equal(typeof def.impl, 'function');

    let optional = false;
    for (const param of def.params) {
      assert.match(param.name, /^[a-z][a-z0-9_]*$/);
      assert.ok(PARAM_TYPES.includes(param.type), param.type);
      assert.match(param.description, sentence);
      // An optional parameter cannot come before a required one.
      assert.ok(param.optional || !optional, param.name);
      optional = optional || Boolean(param.optional);
      if (param.repeating) {
        // Only the last parameter can repeat, and it must be a set.
        assert.equal(param, def.params[def.params.length - 1]);
        assert.ok(param.type in SET_TYPES, param.name);
        assert.ok(param.optional, param.name);
      }
    }
    const paramNames = def.params.map((param) => param.name);
    assert.deepEqual(paramNames, [...new Set(paramNames)]);
  });
}
