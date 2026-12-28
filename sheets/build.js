// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Builds the Google Sheets script: dist/sheets/Code.js and appsscript.json.
//
//   node sheets/build.js [output directory]

import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { functions } from '../functions/index.js';
import { wrappers } from './wrappers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);

async function readJson(file) {
  return JSON.parse(await readFile(path.join(root, file), 'utf8'));
}

/** h3-js and the core library as one script that defines `H3Core`. */
async function bundle() {
  const result = await build({
    entryPoints: [path.join(here, 'entry.js')],
    bundle: true,
    format: 'iife',
    globalName: 'H3Core',
    // h3-js has a build for browsers, which does not load Node modules.
    // Apps Script is neither, but that build runs in it.
    platform: 'browser',
    target: 'es2019',
    // The bundle is mostly h3-js, which is generated code. The formula
    // functions after it are left readable.
    minify: true,
    legalComments: 'none',
    write: false,
  });
  return result.outputFiles[0].text.trim();
}

export async function buildSheets(outDir) {
  const pkg = await readJson('package.json');
  const h3js = await readJson('node_modules/h3-js/package.json');
  const header = [
    '/**',
    ` * h3-spreadsheets ${pkg.version}: H3 functions for Google Sheets.`,
    ' * https://github.com/isaacbrodsky/h3-spreadsheets',
    ' * Copyright 2026 Isaac Brodsky',
    ' * Licensed under the Apache License, Version 2.0.',
    ' *',
    ' * Generated file. To use it, paste it into a script file under',
    ' * Extensions > Apps Script in a spreadsheet.',
    ' *',
    ` * Includes h3-js ${h3js.version}, copyright Uber Technologies, Inc.`,
    ' * Licensed under the Apache License, Version 2.0:',
    ' * https://www.apache.org/licenses/LICENSE-2.0',
    ' *',
    ' * DGGRID Copyright (c) 2015 Southern Oregon University',
    ' */',
  ].join('\n');
  const code = [header, await bundle(), wrappers(functions)].join('\n\n');

  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'Code.js'), code + '\n');
  await copyFile(
    path.join(here, 'appsscript.json'),
    path.join(outDir, 'appsscript.json'),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = path.resolve(
    process.argv[2] ?? path.join(root, 'dist/sheets'),
  );
  await buildSheets(outDir);
  console.log(`Built the Google Sheets script in ${outDir}`);
}
