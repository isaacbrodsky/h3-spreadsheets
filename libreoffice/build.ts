// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Builds the LibreOffice extension: dist/libreoffice/h3.oxt, from the files
// in dist/libreoffice/h3.
//
//   node libreoffice/build.ts [--target cp312-linux-x86_64 ...] [output directory]
//
// This needs the LibreOffice SDK, Python 3 with pip, and zip. h3-py is
// compiled for each version of Python and each platform, so the extension has
// a copy for each target. The default is every target. Set LIBREOFFICE_DIR if
// LibreOffice is not in /usr/lib/libreoffice.

import { execFile } from 'node:child_process';
import { copyFile, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { readVersion, root } from '../build/bundle.ts';
import { generate } from './generate.ts';

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));

/** The platforms, each with the name that pip uses for it. */
const PLATFORMS: Record<string, string> = {
  'linux-x86_64': 'manylinux_2_17_x86_64',
  'linux-aarch64': 'manylinux_2_17_aarch64',
  'macos-arm64': 'macosx_11_0_arm64',
  'windows-x86_64': 'win_amd64',
  'windows-arm64': 'win_arm64',
};

const PYTHONS = ['310', '311', '312', '313', '314', '315'];

/** Every target that h3-py has a build for. `addin.py` picks one by name. */
const TARGETS = PYTHONS.flatMap((python) =>
  Object.keys(PLATFORMS).map((platform) => `cp${python}-${platform}`),
).filter((target) => target !== 'cp310-windows-arm64');

/** Installs h3-py for one target. pip checks the hash of what it downloads. */
async function installH3(target: string, dir: string): Promise<void> {
  const [, python, platform = ''] = /^cp(\d+)-(.*)$/.exec(target) ?? [];
  const pipPlatform = PLATFORMS[platform];
  if (!TARGETS.includes(target) || !python || !pipPlatform) {
    throw new Error(
      `Unknown target: ${target}. The targets are ${TARGETS.join(', ')}`,
    );
  }
  await run('python3', [
    ...['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check'],
    ...['--no-deps', '--no-compile', '--only-binary=:all:', '--require-hashes'],
    ...['--implementation', 'cp', '--python-version', python],
    ...['--platform', pipPlatform, '--target', path.join(dir, target)],
    ...['--requirement', path.join(here, 'requirements.txt')],
  ]);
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

  // A few at a time, to go easy on the package index.
  const queue = [...targets];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        await installH3(next, path.join(dir, 'lib'));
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
