// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import vm from 'node:vm';
import { readVersion } from '../build/bundle.ts';
import { functions } from '../functions/index.ts';
import { buildSheets } from '../sheets/build.ts';
import { wrapper } from '../sheets/wrappers.ts';
import { runBuild } from './cli.ts';
import { list } from './helpers.ts';

// Tests the Sheets script as it is built: the file is loaded into a
// JavaScript context that has only the language's own globals, and its
// formula functions are called there. Apps Script is such a host. It has
// no TextDecoder, no timers, and none of the globals of a browser or of
// Node.

let outDir = '';
let code = '';
let context = vm.createContext({});

/** Runs source in the script's context. What it gives is not typed. */
function runInScript(source: string): unknown {
  return vm.runInContext(source, context);
}

/** Evaluates a formula, written as JavaScript, in the script's context. */
function evaluate(source: string): unknown {
  // The result is copied out of the context as JSON, so that it compares
  // equal to values made here.
  const json = runInScript(`JSON.stringify(${source})`);
  assert.ok(typeof json === 'string');
  const result: unknown = JSON.parse(json);
  return result;
}

/** The message of the error that a formula fails with. */
function errorOf(source: string): unknown {
  return runInScript(
    `(function () { try { ${source}; } catch (e) { return e.message; } })()`,
  );
}

before(async () => {
  outDir = await mkdtemp(path.join(tmpdir(), 'h3-sheets-'));
  await buildSheets(outDir);
  code = await readFile(path.join(outDir, 'Code.js'), 'utf8');
  context = vm.createContext({});
  vm.runInContext(code, context, { filename: 'Code.js' });
});

after(async () => {
  await rm(outDir, { recursive: true });
});

test('the script loads in a host with no browser or Node globals', () => {
  assert.equal(runInScript('typeof H3Core.call'), 'function');
  for (const name of ['TextDecoder', 'setTimeout', 'window', 'process']) {
    assert.equal(runInScript(`typeof ${name}`), 'undefined');
  }
});

test('the script uses no method newer than its target', () => {
  // The build converts newer syntax to ES2019, which every host of the
  // script has, but it cannot convert a call to a newer method.
  const newer =
    /\.(at|replaceAll|findLast|findLastIndex|toSorted|toReversed|toSpliced|with|hasOwn|matchAll|allSettled|any)\(/g;
  assert.deepEqual(code.match(newer) ?? [], []);
});

test('every function in the table is a top-level function', () => {
  for (const def of functions) {
    assert.equal(runInScript(`typeof H3_${def.name}`), 'function', def.name);
  }
});

test('a formula with single values', () => {
  assert.equal(
    evaluate('H3_LATLNG_TO_CELL(37.7759, -122.418, 9)'),
    '8928308280fffff',
  );
  assert.equal(
    evaluate('H3_CELL_TO_LAT("8928308280fffff")'),
    37.77670234943569,
  );
});

test('a formula with ranges', () => {
  assert.deepEqual(
    evaluate('H3_LATLNG_TO_CELL([[37.7759], [""]], [[-122.418], [0]], 9)'),
    [['8928308280fffff'], ['']],
  );
});

test('a formula that fills the cells below', () => {
  const disk = evaluate('H3_GRID_DISK("8928308280fffff", 1)');
  assert.equal(list(disk).length, 7);
  assert.deepEqual(list(disk)[0], ['8928308280fffff']);
});

test('a formula that fails', () => {
  assert.equal(
    errorOf('H3_LATLNG_TO_CELL(37.7759, -122.418, 16)'),
    'H3_LATLNG_TO_CELL: Resolution argument was outside of acceptable range',
  );
  assert.equal(
    errorOf('H3_LATLNG_TO_CELL(37.7759, -122.418)'),
    'H3_LATLNG_TO_CELL: res is required',
  );
  assert.equal(
    errorOf('H3_CELL_TO_LAT("8928308280fffff", 1)'),
    'H3_CELL_TO_LAT: takes at most 1 argument, but was given 2',
  );
});

test('the manifest selects the V8 runtime', async () => {
  const manifest: unknown = JSON.parse(
    await readFile(path.join(outDir, 'appsscript.json'), 'utf8'),
  );
  assert.ok(typeof manifest === 'object' && manifest !== null);
  assert.ok('runtimeVersion' in manifest);
  assert.equal(manifest.runtimeVersion, 'V8');
});

test('a formula function has the help that Sheets shows', () => {
  assert.equal(
    wrapper({
      name: 'EXAMPLE',
      group: 'example',
      description: 'An example.',
      impl: () => '',
      params: [
        { name: 'cell', type: 'index', description: 'A cell.' },
        {
          name: 'res',
          type: 'res',
          description: 'A resolution.',
          optional: true,
        },
      ],
      returns: { shape: 'value', description: 'A result.' },
    }),
    [
      '/**',
      ' * An example.',
      ' *',
      ' * @param {string} cell A cell.',
      ' * @param {number} [res] A resolution.',
      ' * @return A result.',
      ' * @customfunction',
      ' */',
      'function H3_EXAMPLE(cell, res) {',
      "  return H3Core.call('EXAMPLE', Array.prototype.slice.call(arguments));",
      '}',
    ].join('\n'),
  );
});

test('every formula function of the script has its help', () => {
  for (const def of functions) {
    const source = new RegExp(
      `/\\*\\*\\n((?: \\*.*\\n)+?) \\*/\\nfunction H3_${def.name}\\((.*)\\) \\{\\n`,
    ).exec(code);
    assert.ok(source, def.name);
    const [, comment = '', names = ''] = source;
    const lines = comment.trimEnd().split('\n');
    assert.deepEqual(
      names ? names.split(', ') : [],
      def.params.map((param) => param.name),
    );
    // The description, a line for each parameter, what it returns, and the
    // tag that makes it a formula function.
    assert.equal(lines.length, def.params.length + 4, def.name);
    assert.equal(lines[0], ` * ${def.description}`);
    assert.equal(lines[1], ' *');
    def.params.forEach((param, i) => {
      const [, type, optional, name, description] =
        /^ \* @param \{(.+?)\} (\[?)(\w+)\]? (.+)$/.exec(lines[i + 2] ?? '') ??
        [];
      assert.match(type ?? '', /^(\.\.\.)?(string|number|\*)(\[\])?$/);
      assert.equal(optional === '[', param.optional === true, param.name);
      assert.equal(name, param.name);
      assert.equal(description, param.description);
    });
    assert.equal(lines.at(-2), ` * @return ${def.returns.description}`);
    assert.equal(lines.at(-1), ' * @customfunction');
    // Nothing in the text ends the comment or reads as a tag.
    for (const text of [
      def.description,
      def.returns.description,
      ...def.params.map((param) => param.description),
    ]) {
      assert.doesNotMatch(text, /\*\/|[@{}\n]/, def.name);
    }
  }
});

test('a repeating parameter is shown as any number of arguments', () => {
  const source = wrapper({
    name: 'EXAMPLE',
    group: 'example',
    description: 'An example.',
    impl: () => '',
    params: [
      {
        name: 'digit',
        type: 'ints',
        description: 'A digit.',
        optional: true,
        repeating: true,
      },
    ],
    returns: { shape: 'value', description: 'A result.' },
  });
  assert.match(source, /^ \* @param \{\.\.\.number\} \[digit\] A digit\.$/m);
});

test('the script passes on every argument of a repeating parameter', () => {
  assert.equal(
    evaluate('H3_CONSTRUCT_CELL(20, 0, [[6, 0]])'),
    '832830fffffffff',
  );
});

test('the script carries the notices of what it includes', async () => {
  const header = code.slice(0, code.indexOf('*/'));
  assert.match(header, /^ \* Copyright 2026 Isaac Brodsky$/m);
  assert.match(header, /^ \* Includes h3-js \d+\.\d+\.\d+:$/m);
  const notice = await readFile(
    new URL('../node_modules/h3-js/NOTICE', import.meta.url),
    'utf8',
  );
  assert.ok(header.includes(`\n * ${notice.split('\n')[0]}\n`));
  assert.match(
    header,
    /^ \* Copyright \(c\) 2010-2014 Emscripten authors, see AUTHORS file\.$/m,
  );
  assert.match(header, /Apache License, Version 2\.0/);
  assert.match(
    header,
    /DGGRID Copyright \(c\) 2015 Southern Oregon University/,
  );
});

test('the notices of the script are in the NOTICE file, beside it', async () => {
  const notice = await readFile(path.join(outDir, 'NOTICE'), 'utf8');
  const lines = code.slice(0, code.indexOf('*/')).match(/Copyright.+/g);
  assert.equal(lines?.length, 4);
  for (const line of lines) {
    assert.ok(notice.includes(`${line}\n`), line);
  }
  for (const file of ['LICENSE', 'NOTICE']) {
    assert.equal(
      await readFile(path.join(outDir, file), 'utf8'),
      await readFile(new URL(`../${file}`, import.meta.url), 'utf8'),
    );
  }
  assert.match(
    await readFile(path.join(outDir, 'LICENSE'), 'utf8'),
    /Apache License\n +Version 2\.0/,
  );
});

test('the build runs from the command line', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'h3-sheets-cli-'));
  try {
    const out = path.join(dir, 'out');
    const stdout = await runBuild('sheets/build.ts', [out], dir);
    assert.match(stdout, /Built the Google Sheets script in /);
    assert.equal(await readFile(path.join(out, 'Code.js'), 'utf8'), code);
    // Without a directory, it builds into dist/sheets.
    const built = await runBuild('sheets/build.ts', [], dir);
    assert.match(built, /dist[\\/]sheets\n$/);
    assert.equal(
      await readFile(path.join(dir, 'dist/sheets/Code.js'), 'utf8'),
      code,
    );
  } finally {
    await rm(dir, { recursive: true });
  }
});

test('the version of a package is read from its package.json', async () => {
  assert.match(await readVersion('package.json'), /^\d+\.\d+\.\d+/);
  await assert.rejects(readVersion('sheets/appsscript.json'), {
    message: 'sheets/appsscript.json has no version',
  });
});
