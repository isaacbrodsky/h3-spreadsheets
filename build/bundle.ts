// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// What the builds share.

import { build } from 'esbuild';
import { copyFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The directory of the repository. */
export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export const REPOSITORY = 'https://github.com/isaacbrodsky/h3-spreadsheets';

/** The version in a package.json, by the file's path from the root. */
export async function readVersion(file: string): Promise<string> {
  const pkg: unknown = JSON.parse(
    await readFile(path.join(root, file), 'utf8'),
  );
  if (typeof pkg === 'object' && pkg !== null && 'version' in pkg) {
    const { version } = pkg;
    if (typeof version === 'string') {
      return version;
    }
  }
  throw new Error(`${file} has no version`);
}

/**
 * h3-js and the core library as one script that defines `H3Core`, from an
 * entry file that exports `call(name, args)`.
 */
export async function bundle(entry: string): Promise<string> {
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
  // One entry point is built into one file.
  return result.outputFiles
    .map((file) => file.text)
    .join('')
    .trim();
}

/** Copies the licence and the notices into a directory of built files. */
export async function copyNotices(outDir: string): Promise<void> {
  for (const file of ['LICENSE', 'NOTICE']) {
    await copyFile(path.join(root, file), path.join(outDir, file));
  }
}

/** The comment at the top of a built script. NOTICE has the same notices. */
export async function header(
  title: string,
  notes: readonly string[],
): Promise<string> {
  const version = await readVersion('package.json');
  const h3js = await readVersion('node_modules/h3-js/package.json');
  return [
    '/**',
    ` * h3-spreadsheets ${version}: ${title}`,
    ` * ${REPOSITORY}`,
    ' * Copyright 2026 Isaac Brodsky',
    ' * Licensed under the Apache License, Version 2.0.',
    ' *',
    ...notes.map((note) => ` * ${note}`),
    ' *',
    ` * Includes h3-js ${h3js}:`,
    ' * Copyright 2017-2021 Uber Technologies, Inc.',
    ' * Licensed under the Apache License, Version 2.0:',
    ' * https://www.apache.org/licenses/LICENSE-2.0',
    ' *',
    ' * DGGRID Copyright (c) 2015 Southern Oregon University',
    ' *',
    ' * Includes the Emscripten runtime:',
    ' * Copyright (c) 2010-2014 Emscripten authors, see AUTHORS file.',
    ' * Licensed under the MIT license or the University of Illinois/NCSA',
    ' * Open Source License:',
    ' * https://github.com/emscripten-core/emscripten/blob/1.38.43/LICENSE',
    ' */',
  ].join('\n');
}
