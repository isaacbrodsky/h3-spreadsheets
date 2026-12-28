// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import vm from 'node:vm';
import { buildExcel, normalizeBaseUrl } from '../excel/build.ts';
import type { CellValue } from '../core/index.ts';
import { metadata as metadataOf } from '../excel/metadata.ts';
import { functions } from '../functions/index.ts';
import { runBuild } from './cli.ts';

// Tests the Excel add-in as it is built. Its script is loaded into a
// JavaScript context that has only the language's own globals and a
// stand-in for the `CustomFunctions` object that Excel provides, and the
// functions it registers are called as Excel calls them: each argument a
// range, which is an array of rows, and null for an optional argument
// that is left out.
//
// This checks the add-in against how its documentation says Excel
// behaves. It is not a test in Excel.

const BASE_URL = 'https://example.com/h3';
const CELL = '8928308280fffff';

/** A function that the script registers for Excel to call. */
type ExcelFunction = (...args: unknown[]) => unknown;

let outDir = '';
let script = '';
let manifest = '';
let context = vm.createContext({});
/** What functions.json holds, which a test checks is this. */
const metadata = metadataOf(functions);
/** The functions the script registered, by id. */
const registered = new Map<string, ExcelFunction>();

class CustomFunctionsError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

/** Runs source in the script's context. What it gives is not typed. */
function runInScript(source: string): unknown {
  return vm.runInContext(source, context);
}

/** A copy of a value from the script's context, to compare it. */
function copy(value: unknown): unknown {
  const copied: unknown = JSON.parse(JSON.stringify(value));
  return copied;
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isCell(value: unknown): value is CellValue {
  return (
    value === null || ['string', 'number', 'boolean'].includes(typeof value)
  );
}

/** Whether a value is rows of cells, which is what a function returns. */
function isRange(value: unknown): value is CellValue[][] {
  return (
    isArray(value) && value.every((row) => isArray(row) && row.every(isCell))
  );
}

/** The function the script registered under an id. */
function registeredAs(id: string): ExcelFunction {
  const fn = registered.get(id);
  assert.ok(fn, `${id} is not registered`);
  return fn;
}

/** The description of a function in functions.json. */
function described(id: string) {
  const fn = metadata.functions.find((each) => each.id === id);
  assert.ok(fn, `${id} is not described`);
  return fn;
}

interface XmlElement {
  name: string;
  attributes: Record<string, string>;
  children: XmlElement[];
}

/**
 * Parses XML that is a declaration, elements, attributes and text, as the
 * manifest is. Fails on anything else, and if it is not well-formed.
 */
function parseXml(xml: string): XmlElement {
  const top: XmlElement = { name: '', attributes: {}, children: [] };
  const open = [top];
  const text = /^(?:[^<>&]|&(?:amp|lt|gt|quot|apos);)*$/;
  const body = xml.replace(/^<\?xml( [\w:]+="[^"<]*")*\?>\s*/, '');
  const parts = /<(\/?)([\w:.-]+)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|[^<]+/gy;
  let end = 0;
  for (const part of body.matchAll(parts)) {
    const [all, closing, name, attributes = '', empty] = part;
    const parent = open.at(-1);
    assert.ok(parent, `${all} is after the last element`);
    end += all.length;
    if (name === undefined) {
      assert.match(all, text);
      assert.ok(parent !== top || all.trim() === '', 'text outside elements');
    } else if (closing) {
      assert.equal(name, parent.name, `${all} closes nothing`);
      open.pop();
    } else {
      const element: XmlElement = { name, attributes: {}, children: [] };
      for (const [, key = '', value = ''] of attributes.matchAll(
        /([\w:.-]+)="([^"]*)"/g,
      )) {
        assert.ok(!(key in element.attributes), `${key} is given twice`);
        assert.match(value, text);
        element.attributes[key] = value;
      }
      parent.children.push(element);
      if (!empty) {
        open.push(element);
      }
    }
  }
  assert.equal(end, body.length, `not XML: ${body.slice(end, end + 40)}`);
  assert.deepEqual(open, [top], 'an element is not closed');
  const [root, ...others] = top.children;
  assert.ok(root && others.length === 0, 'not one root element');
  return root;
}

// The order the schema of the manifest requires of the elements used here,
// from "How to find the proper order of manifest elements":
// https://github.com/OfficeDev/office-js-docs-pr/blob/main/docs/develop/manifest-element-ordering.md
const ELEMENT_ORDER: Record<string, readonly string[]> = {
  OfficeApp: [
    'Id',
    'AlternateId',
    'Version',
    'ProviderName',
    'DefaultLocale',
    'DisplayName',
    'Description',
    'IconUrl',
    'HighResolutionIconUrl',
    'SupportUrl',
    'AppDomains',
    'Hosts',
    'Requirements',
    'DefaultSettings',
    'Permissions',
    'Dictionary',
    'VersionOverrides',
    'ExtendedOverrides',
  ],
  Requirements: ['Sets', 'Methods'],
  VersionOverrides: [
    'Description',
    'Requirements',
    'Hosts',
    'Resources',
    'WebApplicationInfo',
    'EquivalentAddins',
  ],
  Host: ['Runtimes', 'AllFormFactors', 'DesktopFormFactor'],
  ExtensionPoint: ['Script', 'Page', 'Metadata', 'Namespace'],
  Resources: ['bt:Images', 'bt:Urls', 'bt:ShortStrings', 'bt:LongStrings'],
};

// From "Must contain" for a task pane add-in in
// https://github.com/OfficeDev/office-js-docs-reference/blob/main/docs/manifest/officeapp.md
// and the child elements of CustomFunctions in extensionpoint.md there.
const REQUIRED_ELEMENTS: Record<string, readonly string[]> = {
  OfficeApp: [
    'Id',
    'Version',
    'ProviderName',
    'DefaultLocale',
    'DisplayName',
    'Description',
    'DefaultSettings',
    'Permissions',
  ],
  ExtensionPoint: ['Script', 'Page', 'Metadata', 'Namespace'],
};

function read(file: string): Promise<string> {
  return readFile(path.join(outDir, file), 'utf8');
}

/** Calls a function as Excel does, with single values as 1 by 1 ranges. */
function excel(
  id: string,
  ...args: (CellValue | CellValue[][])[]
): CellValue[][] {
  const ranges = args.map((arg) =>
    arg === null || Array.isArray(arg) ? arg : [[arg]],
  );
  // Results come from another context, so they are copied to compare them.
  const result = copy(registeredAs(id)(...ranges));
  assert.ok(isRange(result), `${id} did not return a range`);
  return result;
}

before(async () => {
  outDir = await mkdtemp(path.join(tmpdir(), 'h3-excel-'));
  await buildExcel(outDir, { baseUrl: BASE_URL });
  script = await read('functions.js');
  manifest = await read('manifest.xml');
  context = vm.createContext({
    CustomFunctions: {
      associate: (id: string, fn: ExcelFunction) => registered.set(id, fn),
      Error: CustomFunctionsError,
      ErrorCode: { invalidValue: '#VALUE!' },
    },
  });
  vm.runInContext(script, context, { filename: 'functions.js' });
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
  const newer =
    /\.(at|replaceAll|findLast|findLastIndex|toSorted|toReversed|toSpliced|with|hasOwn|matchAll|allSettled|any)\(/g;
  assert.deepEqual(script.match(newer) ?? [], []);
});

test('every function is registered and described', async () => {
  const file: unknown = JSON.parse(await read('functions.json'));
  assert.deepEqual(file, copy(metadata));
  const names = functions.map((def) => def.name);
  assert.deepEqual([...registered.keys()], names);
  assert.deepEqual(
    metadata.functions.map((fn) => fn.id),
    names,
  );
});

test('the description of each function is as Excel requires', () => {
  for (const fn of metadata.functions) {
    // An id has letters, digits, underscores and periods, starts with a
    // letter and has three characters or more. So does a name.
    assert.match(fn.id, /^[A-Z][A-Z0-9_.]{2,}$/);
    assert.equal(fn.name, fn.id);
    // A name must not be a cell reference, such as AB12.
    assert.doesNotMatch(fn.name, /^[A-Z]{1,3}[0-9]+$/);
    assert.ok(fn.description.length > 0);
    assert.match(
      fn.helpUrl,
      /^https:\/\/github\.com\/.+\/docs\/api\/.+\.md#h3_/,
    );
    assert.deepEqual(fn.result, { type: 'any', dimensionality: 'matrix' });
  }
});

test('the parameters of each function are those of the table', () => {
  for (const def of functions) {
    const { parameters } = described(def.name);
    assert.deepEqual(
      parameters,
      def.params.map((param) => ({
        name: param.name,
        description: param.description,
        type: 'any',
        dimensionality: 'matrix',
        ...(param.optional ? { optional: true } : {}),
        ...(param.repeating ? { repeating: true } : {}),
      })),
    );
  }
});

test('the help for each function is a section of the reference', async () => {
  for (const fn of metadata.functions) {
    const [, page, anchor] =
      /\/blob\/main\/(docs\/api\/.+\.md)#(.+)$/.exec(fn.helpUrl) ?? [];
    assert.ok(page && anchor, fn.helpUrl);
    const text = await readFile(new URL(`../${page}`, import.meta.url), 'utf8');
    assert.ok(
      text.includes(`\n## ${anchor.toUpperCase()}\n`),
      `${page} has no section ${anchor}`,
    );
  }
});

test('a formula with single values', () => {
  assert.deepEqual(excel('LATLNG_TO_CELL', 37.7759, -122.418, 9), [[CELL]]);
  assert.deepEqual(excel('IS_PENTAGON', CELL), [[false]]);
  assert.match(String(excel('VERSION')[0]?.[0]), /^\d+\.\d+\.\d+/);
});

test('a formula with ranges', () => {
  assert.deepEqual(
    excel('LATLNG_TO_CELL', [[37.7759], [0]], [[-122.418], [0]], 9),
    [[CELL], ['89754e64993ffff']],
  );
});

test('a formula that fills cells', () => {
  assert.equal(excel('GRID_DISK', CELL, 1).length, 7);
  assert.deepEqual(excel('CELL_TO_LATLNG', CELL), [
    [37.77670234943569, -122.41845932318311],
  ]);
  assert.deepEqual(excel('COMPACT_CELLS', excel('CELL_TO_CHILDREN', CELL)), [
    [CELL],
  ]);
});

test('an optional argument that is left out is null', () => {
  assert.deepEqual(excel('CELL_TO_PARENT', CELL, null), [['8828308281fffff']]);
  assert.deepEqual(excel('CELL_TO_PARENT', CELL, 3), [['832830fffffffff']]);
  assert.deepEqual(
    excel('CELL_AREA', CELL, null),
    excel('CELL_AREA', CELL, 'km2'),
  );
});

test('the arguments of a repeating parameter are one array of ranges', () => {
  const construct = registeredAs('CONSTRUCT_CELL');
  const result = (...args: unknown[]): unknown => copy(construct(...args));
  const { parameters } = described('CONSTRUCT_CELL');
  assert.deepEqual(
    parameters.map((parameter) => 'repeating' in parameter),
    [false, true],
  );
  assert.deepEqual(result([[4]], []), [['8009fffffffffff']]);
  assert.deepEqual(result([[4]], null), [['8009fffffffffff']]);
  // =H3GEO.CONSTRUCT_CELL(20, 0, 6, 0)
  assert.deepEqual(result([[20]], [[[0]], [[6]], [[0]]]), [
    ['832830fffffffff'],
  ]);
  // =H3GEO.CONSTRUCT_CELL(20, 0, B1:C1)
  assert.deepEqual(result([[20]], [[[0]], [[6, 0]]]), [['832830fffffffff']]);
  // An argument that Excel adds after the parameters is still left out.
  assert.deepEqual(result([[20]], [[[0]]], { address: 'Sheet1!A1' }), [
    ['81283ffffffffff'],
  ]);
});

test('a blank cell gives a blank', () => {
  assert.deepEqual(excel('CELL_TO_LAT', ''), [['']]);
  assert.deepEqual(excel('CELL_TO_LAT', [[CELL], ['']]), [
    [37.77670234943569],
    [''],
  ]);
  assert.deepEqual(excel('GRID_DISK', '', 1), [['']]);
});

// What Excel gives for a blank cell in a range is not documented. A null is
// a blank, as '' is. A 0 is the number, which cannot be told from a 0 that
// was entered.
test('a blank cell in a range as null and as 0', () => {
  assert.deepEqual(excel('CELL_TO_LAT', [[CELL], [null]]), [
    [37.77670234943569],
    [''],
  ]);
  assert.deepEqual(
    excel('LATLNG_TO_CELL', [[37.7759], [null]], [[-122.418], [null]], 9),
    [[CELL], ['']],
  );
  assert.deepEqual(excel('COMPACT_CELLS', [[CELL], [null], ['']]), [[CELL]]);
  assert.deepEqual(
    excel('LATLNG_TO_CELL', [[37.7759], [0]], [[-122.418], [0]], 9),
    [[CELL], ['89754e64993ffff']],
  );
  assert.throws(
    () => excel('CELL_TO_LAT', [[CELL], [0]]),
    (error) =>
      error instanceof CustomFunctionsError &&
      error.message.startsWith('H3GEO.CELL_TO_LAT: row 2: '),
  );
  assert.throws(
    () => excel('COMPACT_CELLS', [[CELL], [0]]),
    CustomFunctionsError,
  );
});

test('arguments that Excel adds after the parameters are left out', () => {
  const invocation = { address: 'Sheet1!A1' };
  const result = registeredAs('IS_PENTAGON')([[CELL]], invocation);
  assert.deepEqual(copy(result), [[false]]);
});

test('an error is a #VALUE! error with a message', () => {
  assert.throws(
    () => excel('CELL_TO_LAT', 5),
    (error) => {
      assert.ok(error instanceof CustomFunctionsError);
      assert.equal(error.code, '#VALUE!');
      assert.equal(
        error.message,
        'H3GEO.CELL_TO_LAT: cell must be an H3 cell as text, such as "8928308280fffff"',
      );
      return true;
    },
  );
  assert.throws(() => excel('LATLNG_TO_CELL', 0, 0, 16), {
    message:
      'H3GEO.LATLNG_TO_CELL: Resolution argument was outside of acceptable range',
  });
});

test('the manifest points to the files at the base URL', () => {
  for (const file of ['functions.js', 'functions.json', 'functions.html']) {
    assert.ok(
      manifest.includes(`DefaultValue="https://example.com/h3/${file}"`),
    );
  }
  assert.ok(!manifest.includes('localhost'));
  assert.ok(
    manifest.includes(
      '<bt:String id="Functions.Namespace" DefaultValue="H3GEO" />',
    ),
  );
  // The version of the package, with the fourth part Office versions have.
  assert.match(manifest, /<Version>\d+\.\d+\.\d+\.0<\/Version>/);
});

test('the manifest is XML with its elements in the order of the schema', () => {
  const root = parseXml(manifest);
  assert.equal(root.name, 'OfficeApp');
  assert.equal(
    root.attributes['xmlns'],
    'http://schemas.microsoft.com/office/appforoffice/1.1',
  );
  assert.equal(root.attributes['xsi:type'], 'TaskPaneApp');
  // Each prefix is declared.
  for (const prefix of manifest.matchAll(/[<\s]\/?(\w+):\w+[\s=>]/g)) {
    assert.ok(
      prefix[1] === 'xmlns' || `xmlns:${prefix[1]}` in root.attributes,
      prefix[0],
    );
  }

  const elements = (parent: XmlElement): XmlElement[] => [
    parent,
    ...parent.children.flatMap(elements),
  ];
  const checked = new Set<string>();
  for (const element of elements(root)) {
    const order = ELEMENT_ORDER[element.name];
    if (order) {
      const places = element.children.map((child) => order.indexOf(child.name));
      assert.ok(!places.includes(-1), `${element.name} has an unknown element`);
      assert.deepEqual(
        places,
        [...new Set(places)].sort((a, b) => a - b),
        `the elements of ${element.name} are out of order`,
      );
      for (const name of REQUIRED_ELEMENTS[element.name] ?? []) {
        assert.ok(
          element.children.some((child) => child.name === name),
          `${element.name} has no ${name}`,
        );
      }
      checked.add(element.name);
    }
  }
  assert.deepEqual([...checked].sort(), Object.keys(ELEMENT_ORDER).sort());
});

test('XML that is not well-formed is not parsed', () => {
  assert.deepEqual(parseXml('<a b="1 &amp; 2"><c />text</a>'), {
    name: 'a',
    attributes: { b: '1 &amp; 2' },
    children: [{ name: 'c', attributes: {}, children: [] }],
  });
  for (const xml of [
    '<a><b></a></b>',
    '<a>',
    '<a></a></a>',
    '<a></a><b></b>',
    '<a b=1></a>',
    '<a b="1" b="2"></a>',
    '<a b="<"></a>',
    '<a>a & b</a>',
    '<a>></a>',
    'text',
    '',
  ]) {
    assert.throws(() => parseXml(xml), xml);
  }
});

test('every resource the manifest names is defined', () => {
  const used = [...manifest.matchAll(/resid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 0);
  for (const id of used) {
    assert.ok(manifest.includes(` id="${id}" `), `${id} is not defined`);
  }
});

test('the page loads the Excel runtime and the script', async () => {
  const page = await read('functions.html');
  // The runtime is first, from the address in Microsoft's template.
  assert.deepEqual(
    [...page.matchAll(/<script\s+src="([^"]*)"/g)].map((match) => match[1]),
    [
      'https://appsforoffice.microsoft.com/lib/1.1/hosted/custom-functions-runtime.js',
      'functions.js',
    ],
  );
  // Someone who opens the page is told what it is for.
  assert.match(page, /<p>This page exists just for Excel to load/);
});

test('the base URL', () => {
  assert.equal(normalizeBaseUrl('https://example.com'), 'https://example.com/');
  assert.equal(
    normalizeBaseUrl('https://example.com/a'),
    'https://example.com/a/',
  );
  assert.equal(
    normalizeBaseUrl('https://example.com/a/'),
    'https://example.com/a/',
  );
  assert.throws(
    () => normalizeBaseUrl('http://example.com/'),
    /must be an https URL/,
  );
  assert.throws(() => normalizeBaseUrl('example'), /is not a URL/);
});

test('the script carries the notices of what it includes', () => {
  const header = script.slice(0, script.indexOf('*/'));
  assert.match(header, /^ \* Copyright 2026 Isaac Brodsky$/m);
  assert.match(header, /^ \* Includes h3-js \d+\.\d+\.\d+:$/m);
  assert.match(header, /^ \* Copyright 2017-2021 Uber Technologies, Inc\.$/m);
  assert.match(
    header,
    /^ \* Copyright \(c\) 2010-2014 Emscripten authors, see AUTHORS file\.$/m,
  );
  assert.match(
    header,
    /DGGRID Copyright \(c\) 2015 Southern Oregon University/,
  );
});

test('the add-in has the licence and the notices', async () => {
  for (const file of ['LICENSE', 'NOTICE']) {
    assert.equal(
      await read(file),
      await readFile(new URL(`../${file}`, import.meta.url), 'utf8'),
    );
  }
});

test('the build runs from the command line', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'h3-excel-cli-'));
  const out = path.join(dir, 'out');
  const built = (file: string): Promise<string> =>
    readFile(path.join(out, file), 'utf8');
  try {
    // The base URL as an option.
    const stdout = await runBuild(
      'excel/build.ts',
      ['--base-url', BASE_URL, out],
      dir,
    );
    assert.match(stdout, /Built the Excel add-in in .+, to be served from /);
    assert.equal(await built('manifest.xml'), manifest);
    assert.equal(await built('functions.js'), script);
    // The base URL from the environment.
    await runBuild('excel/build.ts', [out], dir, {
      H3_EXCEL_BASE_URL: 'https://example.org/',
    });
    assert.match(
      await built('manifest.xml'),
      /DefaultValue="https:\/\/example\.org\/functions\.json"/,
    );
    // Without one, it is the address for trying the add-in. Without a
    // directory, it builds into dist/excel.
    const local = await runBuild('excel/build.ts', [], dir);
    assert.match(local, /dist[\\/]excel, to be served from /);
    assert.match(
      await readFile(path.join(dir, 'dist/excel/manifest.xml'), 'utf8'),
      /DefaultValue="https:\/\/localhost:3000\/functions\.json"/,
    );
  } finally {
    await rm(dir, { recursive: true });
  }
});
