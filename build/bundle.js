// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// What the builds of the Google Sheets script and the Excel add-in share.

import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The directory of the repository. */
export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export const REPOSITORY = 'https://github.com/isaacbrodsky/h3-spreadsheets';

/** A JSON file of the repository, by its path from the root. */
export async function readJson(file) {
  return JSON.parse(await readFile(path.join(root, file), 'utf8'));
}

/**
 * h3-js and the core library as one script that defines `H3Core`, from an
 * entry file that exports `call(name, args)`.
 */
export async function bundle(entry) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    format: 'iife',
    globalName: 'H3Core',
    // h3-js has a build for browsers, which does not load Node modules.
    // Apps Script and the runtime of Excel functions are not browsers,
    // but that build runs in them.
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

/** The comment at the top of a built script. */
export async function header(title, notes) {
  const pkg = await readJson('package.json');
  const h3js = await readJson('node_modules/h3-js/package.json');
  return [
    '/**',
    ` * h3-spreadsheets ${pkg.version}: ${title}`,
    ` * ${REPOSITORY}`,
    ' * Copyright 2026 Isaac Brodsky',
    ' * Licensed under the Apache License, Version 2.0.',
    ' *',
    ...notes.map((note) => ` * ${note}`),
    ' *',
    ` * Includes h3-js ${h3js.version}, copyright Uber Technologies, Inc.`,
    ' * Licensed under the Apache License, Version 2.0:',
    ' * https://www.apache.org/licenses/LICENSE-2.0',
    ' *',
    ' * DGGRID Copyright (c) 2015 Southern Oregon University',
    ' */',
  ].join('\n');
}
