// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Builds the website: dist/site, with the README as its home page, the
// function reference, the Google Sheets script in sheets/ and the Excel
// add-in in excel/.
//
//   node site/build.ts [--base-url URL] [output directory]
//
// The base URL is the HTTPS address the site will be served from. The
// manifest of the Excel add-in needs it, to say where the add-in's files
// are. It can also be given in the environment variable H3_SITE_BASE_URL.
// Without one it is https://localhost:3000/.
//
// The home page has the date of the build. It is today, or the time in the
// environment variable SOURCE_DATE_EPOCH, in seconds.

import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { root } from '../build/bundle.ts';
import {
  buildExcel,
  DEFAULT_BASE_URL,
  normalizeBaseUrl,
} from '../excel/build.ts';
import { buildSheets } from '../sheets/build.ts';
import { render, titleOf, type Page } from './render.ts';
import { downloads, template, type NavLink } from './template.ts';

const here = path.dirname(fileURLToPath(import.meta.url));

/** The home page, and a page for each file of the function reference. */
export async function sitePages(): Promise<Page[]> {
  const files = await readdir(path.join(root, 'docs/api'));
  return [
    { source: 'README.md', output: 'index.html' },
    ...files.sort().map((file) => ({
      source: `docs/api/${file}`,
      output: `reference/${path.basename(file, '.md')}.html`,
    })),
  ];
}

/** A date as on the home page, such as Dec 28, 2026. */
export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Builds the site. The date is when it was updated, which is now. */
export async function buildSite(
  outDir: string,
  {
    baseUrl = DEFAULT_BASE_URL,
    date = new Date(),
  }: { baseUrl?: string; date?: Date } = {},
): Promise<void> {
  const updated = formatDate(date);
  const pages = await sitePages();
  const sources = await Promise.all(
    pages.map(async (page) => ({
      page,
      markdown: await readFile(path.join(root, page.source), 'utf8'),
    })),
  );
  const nav: NavLink[] = sources.map(({ page, markdown }) => ({
    output: page.output,
    title: page.output === 'index.html' ? 'Home' : titleOf(markdown),
  }));

  for (const { page, markdown } of sources) {
    const file = path.join(outDir, page.output);
    const isHome = page.output === 'index.html';
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(
      file,
      template({
        title: titleOf(markdown),
        root: isHome ? '' : '../',
        nav,
        body:
          (isHome ? downloads(updated) : '') + render(markdown, page, pages),
      }),
    );
  }
  await copyFile(path.join(here, 'style.css'), path.join(outDir, 'style.css'));
  // GitHub Pages is to serve the files as they are.
  await writeFile(path.join(outDir, '.nojekyll'), '');

  await buildSheets(path.join(outDir, 'sheets'));
  await buildExcel(path.join(outDir, 'excel'), {
    baseUrl: new URL('excel/', normalizeBaseUrl(baseUrl)).href,
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    options: { 'base-url': { type: 'string' } },
    allowPositionals: true,
  });
  const baseUrl =
    values['base-url'] || process.env['H3_SITE_BASE_URL'] || DEFAULT_BASE_URL;
  const outDir = path.resolve(positionals[0] ?? path.join(root, 'dist/site'));
  // The standard variable for the date of a build that is to be repeatable.
  const epoch = process.env['SOURCE_DATE_EPOCH'];
  await buildSite(
    outDir,
    epoch ? { baseUrl, date: new Date(Number(epoch) * 1000) } : { baseUrl },
  );
  console.log(`Built the website in ${outDir}, to be served from ${baseUrl}`);
}
