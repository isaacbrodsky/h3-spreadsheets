// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FunctionDef } from '../core/index.ts';
import {
  calcAddIns,
  camelCase,
  generate,
  idl,
  supported,
  signatures,
} from '../libreoffice/generate.ts';

// These check the generated files. The tests in libreoffice/test run the
// extension.

test('the extension has the supported functions', () => {
  assert.deepEqual(
    supported.map((def) => def.name),
    [
      'LATLNG_TO_CELL',
      'CELL_TO_LATLNG',
      'CONSTRUCT_CELL',
      'COMPACT_CELLS',
      'GRID_DISK',
    ],
  );
});

test('names are converted to camel case', () => {
  assert.equal(camelCase('LATLNG_TO_CELL'), 'latlngToCell');
  assert.equal(camelCase('GET_RES0_CELLS'), 'getRes0Cells');
  assert.equal(camelCase('k'), 'k');
});

test('the interface has a method for each function', () => {
  const text = idl(supported);
  assert.match(
    text,
    /sequence< sequence< any > > gridDisk\(\[in\] any origin, \[in\] any k\);/,
  );
  // A repeating parameter is a sequence.
  assert.match(
    text,
    /constructCell\(\[in\] any baseCell, \[in\] sequence< any > digit\);/,
  );
});

test('Calc gets the names and help text, escaped', () => {
  const def: FunctionDef = {
    name: 'SOME_NAME',
    group: 'indexing',
    description: 'Less < than & "more" >.',
    params: [{ name: 'base_cell', type: 'int', description: 'A number.' }],
    returns: { shape: 'value', description: 'A value.' },
    impl: () => 1,
  };
  const xcu = calcAddIns([def]);
  assert.ok(xcu.includes('Less &lt; than &amp; &quot;more&quot; &gt;.'));
  assert.ok(xcu.includes('<node oor:name="someName" oor:op="replace">'));
  assert.ok(xcu.includes('<value xml:lang="en-US">H3_SOME_NAME</value>'));
  assert.ok(xcu.includes('<node oor:name="baseCell" oor:op="replace">'));
  assert.ok(xcu.includes('<value xml:lang="en-US">base_cell</value>'));
});

test('the Python runtime gets the signatures', () => {
  const { functions } = signatures(supported);
  assert.deepEqual(
    functions.find((def) => def.name === 'CONSTRUCT_CELL'),
    {
      name: 'CONSTRUCT_CELL',
      method: 'constructCell',
      shape: 'value',
      params: [
        { name: 'base_cell', type: 'int', optional: false, repeating: false },
        { name: 'digit', type: 'ints', optional: true, repeating: true },
      ],
    },
  );
});

test('the description has the version', () => {
  const files = generate('1.2.3');
  assert.ok(files['description.xml']?.includes('<version value="1.2.3"/>'));
  assert.ok(files['META-INF/manifest.xml']?.includes('addin.py'));
});
