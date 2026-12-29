// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Builds the LibreOffice extension: dist/libreoffice/h3.oxt, from the files
// in dist/libreoffice/h3.
//
//   node libreoffice/build.ts [--target cp312-linux-x86_64 ...] [output directory]
//
// This needs the LibreOffice SDK, uv and zip. Set LIBREOFFICE_DIR if
// LibreOffice is not in /usr/lib/libreoffice.
//
// A target is a version of Python and a platform. The extension contains the
// h3-py build for each target it is given, or for all of them by default.

import { execFile } from 'node:child_process';
import { copyFile, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { readVersion, root } from '../build/bundle.ts';
import { generate } from './generate.ts';

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));

/** The platforms, each with the name that uv uses for it. */
const PLATFORMS: Record<string, string> = {
  'linux-x86_64': 'x86_64-manylinux_2_17',
  'linux-aarch64': 'aarch64-manylinux_2_17',
  'macos-arm64': 'aarch64-apple-darwin',
  'windows-x86_64': 'x86_64-pc-windows-msvc',
  'windows-arm64': 'aarch64-pc-windows-msvc',
};

const PYTHONS = ['310', '311', '312', '313', '314', '315'];

/** Every target that h3-py has a build for. `addin.py` picks one by name. */
const TARGETS = PYTHONS.flatMap((python) =>
  Object.keys(PLATFORMS).map((platform) => `cp${python}-${platform}`),
).filter((target) => target !== 'cp310-windows-arm64');

/** Installs h3-py for one target. uv checks the hash of what it downloads. */
async function installH3(
  target: string,
  dir: string,
  requirements: string,
): Promise<void> {
  const [, python = '', platform = ''] = /^cp(\d+)-(.*)$/.exec(target) ?? [];
  const uvPlatform = PLATFORMS[platform];
  if (!TARGETS.includes(target) || !uvPlatform) {
    throw new Error(
      `Unknown target: ${target}. The targets are ${TARGETS.join(', ')}`,
    );
  }
  await run('uv', [
    ...['pip', 'install', '--quiet', '--no-deps', '--require-hashes'],
    ...['--only-binary', ':all:'],
    ...['--python-version', python.replace('3', '3.')],
    ...['--python-platform', uvPlatform, '--target', path.join(dir, target)],
    ...['--requirements', requirements],
  ]);
  // uv leaves its lock file behind.
  await rm(path.join(dir, target, '.lock'), { force: true });
}

async function build(
  outDir: string,
  targets: readonly string[],
): Promise<void> {
  const dir = path.join(outDir, 'h3');
  const oxt = path.join(outDir, 'h3.oxt');
  await rm(dir, { recursive: true, force: true });
  await rm(oxt, { force: true });

  await cp(path.join(here, 'python'), dir, {
    recursive: true,
    filter: (file) => !file.includes('__pycache__'),
  });
  await mkdir(path.join(dir, 'META-INF'), { recursive: true });
  for (const [file, text] of Object.entries(
    generate(await readVersion('package.json')),
  )) {
    await writeFile(path.join(dir, file), text);
  }
  await copyFile(path.join(root, 'LICENSE'), path.join(dir, 'LICENSE'));
  await copyFile(path.join(here, 'NOTICE'), path.join(dir, 'NOTICE'));

  const office = process.env['LIBREOFFICE_DIR'] || '/usr/lib/libreoffice';
  await run(path.join(office, 'sdk/bin/unoidl-write'), [
    path.join(office, 'program/types.rdb'),
    path.join(dir, 'h3.idl'),
    path.join(dir, 'h3.rdb'),
  ]);

  // The version of h3-py in uv.lock, with its hashes.
  const requirements = path.join(outDir, 'requirements.txt');
  await run('uv', [
    ...['export', '--quiet', '--locked', '--no-dev', '--project', here],
    ...['--output-file', requirements],
  ]);
  // A few at a time, to go easy on the package index.
  const queue = [...targets];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        await installH3(next, path.join(dir, 'lib'), requirements);
      }
    }),
  );

  await run('zip', ['-q', '-r', '-X', oxt, '.'], { cwd: dir });
}

const { values, positionals } = parseArgs({
  options: { target: { type: 'string', multiple: true } },
  allowPositionals: true,
});
const outDir = path.resolve(positionals[0] ?? 'dist/libreoffice');
await build(outDir, values.target ?? TARGETS);
console.log(`Built the LibreOffice extension in ${outDir}`);
