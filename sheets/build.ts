// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Builds the Google Sheets script: dist/sheets/Code.js and appsscript.json.
//
//   node sheets/build.ts [output directory]

import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle, copyNotices, header } from '../build/bundle.ts';
import { functions } from '../functions/index.ts';
import { wrappers } from './wrappers.ts';

const here = path.dirname(fileURLToPath(import.meta.url));

export async function buildSheets(outDir: string): Promise<void> {
  const code = [
    await header('H3 functions for Google Sheets.', [
      'Generated file. To install it, paste it into a script file under',
      'Extensions > Apps Script in your spreadsheet.',
    ]),
    await bundle(path.join(here, 'entry.ts')),
    wrappers(functions),
  ].join('\n\n');

  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'Code.js'), code + '\n');
  await copyFile(
    path.join(here, 'appsscript.json'),
    path.join(outDir, 'appsscript.json'),
  );
  await copyNotices(outDir);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = path.resolve(process.argv[2] ?? 'dist/sheets');
  await buildSheets(outDir);
  console.log(`Built the Google Sheets script in ${outDir}`);
}
