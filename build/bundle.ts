// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Code shared by the builds.

import { build } from 'esbuild';
import { copyFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository root. */
export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export const REPOSITORY = 'https://github.com/isaacbrodsky/h3-spreadsheets';

/** Reads the version from a package.json, given its path from the root. */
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
 * Bundles h3-js and the core library into one script that defines `H3Core`.
 * The entry file must export `call(name, args)`.
 */
export async function bundle(entry: string): Promise<string> {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    format: 'iife',
    globalName: 'H3Core',
    // Uses the h3-js build for browsers, which does not load Node modules.
    // It also runs in Apps Script and in the runtime of Excel functions.
    platform: 'browser',
    target: 'es2019',
    // The bundle is mostly h3-js, which is generated code. The formula
    // functions after it are not minified.
    minify: true,
    legalComments: 'none',
    write: false,
  });
  // There is one entry point, so there is one output file.
  return result.outputFiles
    .map((file) => file.text)
    .join('')
    .trim();
}

/** Copies LICENSE and NOTICE into a directory of built files. */
export async function copyNotices(outDir: string): Promise<void> {
  for (const file of ['LICENSE', 'NOTICE']) {
    await copyFile(path.join(root, file), path.join(outDir, file));
  }
}

/**
 * Returns the comment at the top of a built script. The NOTICE file contains
 * the same notices.
 */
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
