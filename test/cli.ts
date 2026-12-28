// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);

/**
 * Runs a build script from the command line in the directory `cwd` and
 * returns its output. Of the variables the builds read, only those in `env`
 * are set.
 */
export async function runBuild(
  script: string,
  args: readonly string[],
  cwd: string,
  env: Record<string, string> = {},
): Promise<string> {
  const {
    H3_EXCEL_BASE_URL: _excel,
    H3_SITE_BASE_URL: _site,
    SOURCE_DATE_EPOCH: _epoch,
    ...rest
  } = process.env;
  const { stdout } = await run(
    process.execPath,
    [fileURLToPath(new URL(`../${script}`, import.meta.url)), ...args],
    { cwd, env: { ...rest, ...env } },
  );
  return stdout;
}
