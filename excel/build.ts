// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Builds the Excel add-in: dist/excel/manifest.xml and the files it
// points to, functions.js, functions.json and functions.html.
//
//   node excel/build.ts [--base-url URL] [output directory]
//
// The base URL is the HTTPS address the files will be served from, which
// is written into the manifest. It can also be given in the environment
// variable H3_EXCEL_BASE_URL. Without one it is https://localhost:3000/,
// for trying the add-in from a server on the same computer.

import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { bundle, copyNotices, header, readVersion } from '../build/bundle.ts';
import { functions } from '../functions/index.ts';
import { associations } from './associations.ts';
import { manifest } from './manifest.ts';
import { metadata } from './metadata.ts';

const here = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULT_BASE_URL = 'https://localhost:3000/';

/** The base URL with a slash at the end, so that file names resolve in it. */
export function normalizeBaseUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error(`The base URL is not a URL: ${baseUrl}`);
  }
  if (url.protocol !== 'https:') {
    throw new Error(`The base URL must be an https URL: ${baseUrl}`);
  }
  return url.href.endsWith('/') ? url.href : `${url.href}/`;
}

export async function buildExcel(
  outDir: string,
  { baseUrl = DEFAULT_BASE_URL }: { baseUrl?: string } = {},
): Promise<void> {
  const version = await readVersion('package.json');
  const code = [
    await header('H3 functions for Excel.', [
      'Generated file. It is the script of the Excel add-in that',
      'manifest.xml describes.',
    ]),
    await bundle(path.join(here, 'entry.ts')),
    associations(functions),
  ].join('\n\n');

  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'functions.js'), code + '\n');
  await writeFile(
    path.join(outDir, 'functions.json'),
    JSON.stringify(metadata(functions), null, 2) + '\n',
  );
  await copyFile(
    path.join(here, 'functions.html'),
    path.join(outDir, 'functions.html'),
  );
  await writeFile(
    path.join(outDir, 'manifest.xml'),
    manifest({ baseUrl: normalizeBaseUrl(baseUrl), version }),
  );
  await copyNotices(outDir);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    options: { 'base-url': { type: 'string' } },
    allowPositionals: true,
  });
  const baseUrl =
    values['base-url'] || process.env['H3_EXCEL_BASE_URL'] || DEFAULT_BASE_URL;
  const outDir = path.resolve(positionals[0] ?? 'dist/excel');
  await buildExcel(outDir, { baseUrl });
  console.log(
    `Built the Excel add-in in ${outDir}, to be served from ${baseUrl}`,
  );
}
