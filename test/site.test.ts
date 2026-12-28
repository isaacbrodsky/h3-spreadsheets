// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { buildExcel } from '../excel/build.ts';
import { buildSheets } from '../sheets/build.ts';
import { buildSite, formatDate, sitePages } from '../site/build.ts';
import {
  render,
  siteLink,
  SITE_NAME,
  slug,
  titleOf,
  type Page,
} from '../site/render.ts';

// Tests the website as it is built: its pages, that the links between
// them lead somewhere, and that it has the Google Sheets script and the
// Excel add-in.

const run = promisify(execFile);
const BASE_URL = 'https://example.org/h3/';

// The date the site is built with here: Dec 28, 2026.
const EPOCH = 1798416000;
const DATE = new Date(EPOCH * 1000);

let dir = '';
const read = (file: string): Promise<string> =>
  readFile(path.join(dir, file), 'utf8');

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'h3-site-'));
  await buildSite(path.join(dir, 'site'), { baseUrl: BASE_URL, date: DATE });
  await buildSheets(path.join(dir, 'sheets'));
  await buildExcel(path.join(dir, 'excel'), { baseUrl: `${BASE_URL}excel/` });
});

after(async () => {
  await rm(dir, { recursive: true });
});

const HOME: Page = { source: 'README.md', output: 'index.html' };
const INDEXING: Page = {
  source: 'docs/api/indexing.md',
  output: 'reference/indexing.html',
};
const REGIONS: Page = {
  source: 'docs/api/regions.md',
  output: 'reference/regions.html',
};
const PAGES = [HOME, INDEXING, REGIONS];

test('the site has the home page and a page for each reference file', async () => {
  const pages = await sitePages();
  assert.deepEqual(pages[0], HOME);
  assert.ok(pages.some((page) => page.output === INDEXING.output));
  assert.equal(pages.length, 10);
  for (const page of pages) {
    const html = await read(path.join('site', page.output));
    assert.match(html, /^<!doctype html>/);
    assert.match(html, new RegExp(`<title>[^<]+ - ${SITE_NAME}</title>`));
  }
});

test('the home page is the README, with the downloads', async () => {
  const html = await read('site/index.html');
  assert.ok(html.includes('<p>Updated Dec 28, 2026</p>'));
  assert.ok(
    html.includes('For Google Sheets: add <a href="sheets/Code.js" download>'),
  );
  assert.ok(
    html.includes('For Excel: sideload <a href="excel/manifest.xml" download>'),
  );
  assert.ok(html.includes('<h1 id="google-sheets">Google Sheets</h1>'));
  assert.ok(html.includes('<a href="reference/indexing.html">'));
  assert.ok(!html.includes('<aside>\n<aside>'));
  // Only the home page has the downloads.
  assert.ok(!(await read('site/reference/indexing.html')).includes('<aside>'));
});

test('a reference page has a heading to link to for each function', async () => {
  const html = await read('site/reference/indexing.html');
  assert.ok(html.includes('<h2 id="h3_latlng_to_cell">H3_LATLNG_TO_CELL</h2>'));
  assert.ok(html.includes('<link rel="stylesheet" href="../style.css" />'));
  assert.ok(html.includes('<a href="../index.html">Home</a>'));
  assert.ok(
    html.includes('<a href="../reference/regions.html">Region functions</a>'),
  );
});

test('every link within the site leads to a file and a heading of it', async () => {
  const pages = await sitePages();
  let checked = 0;
  for (const page of pages) {
    const html = await read(path.join('site', page.output));
    for (const [, href = ''] of html.matchAll(/ href="([^"]*)"/g)) {
      if (/^[a-z]+:/.test(href)) {
        continue;
      }
      const [file = '', fragment] = href.split('#');
      const target = path.join(
        'site',
        file ? path.join(path.dirname(page.output), file) : page.output,
      );
      await assert.doesNotReject(
        access(path.join(dir, target)),
        `${page.output} links to ${href}`,
      );
      if (fragment !== undefined) {
        assert.ok(
          (await read(target)).includes(` id="${fragment}"`),
          `${page.output} links to ${href}`,
        );
      }
      checked++;
    }
  }
  assert.ok(checked > 100);
});

test('the site has the Google Sheets script and the Excel add-in', async () => {
  for (const file of [
    'sheets/Code.js',
    'sheets/appsscript.json',
    'excel/functions.js',
    'excel/functions.json',
    'excel/functions.html',
    'excel/manifest.xml',
  ]) {
    assert.equal(await read(path.join('site', file)), await read(file), file);
  }
  // The add-in's files are in the excel directory of the site.
  assert.match(
    await read('site/excel/manifest.xml'),
    /DefaultValue="https:\/\/example\.org\/h3\/excel\/functions\.json"/,
  );
  assert.equal(await read('site/.nojekyll'), '');
  assert.match(await read('site/style.css'), /color-scheme/);
});

test('a link to a page of the site is relative to the page it is on', () => {
  assert.equal(
    siteLink('docs/api/indexing.md', HOME, PAGES),
    'reference/indexing.html',
  );
  assert.equal(
    siteLink('regions.md#h3_cells_to_wkt', INDEXING, PAGES),
    'regions.html#h3_cells_to_wkt',
  );
  assert.equal(siteLink('../../README.md', INDEXING, PAGES), '../index.html');
});

test('a link to another file of the repository goes to GitHub', () => {
  assert.equal(
    siteLink('DEVELOPMENT.md#excel-add-in', HOME, PAGES),
    'https://github.com/isaacbrodsky/h3-spreadsheets/blob/main/DEVELOPMENT.md#excel-add-in',
  );
  assert.equal(
    siteLink('../../core/definition.ts', INDEXING, PAGES),
    'https://github.com/isaacbrodsky/h3-spreadsheets/blob/main/core/definition.ts',
  );
});

test('a link to an address or within the page is unchanged', () => {
  assert.equal(
    siteLink('https://h3geo.org/', HOME, PAGES),
    'https://h3geo.org/',
  );
  assert.equal(
    siteLink('mailto:a@example.org', HOME, PAGES),
    'mailto:a@example.org',
  );
  assert.equal(siteLink('#functions', HOME, PAGES), '#functions');
});

test('Markdown is rendered with its links and headings for the site', () => {
  assert.equal(
    render(
      '## The `code` & more\n\nSee [regions](regions.md).',
      INDEXING,
      PAGES,
    ),
    '<h2 id="the-code--more">The <code>code</code> &amp; more</h2>\n' +
      '<p>See <a href="regions.html">regions</a>.</p>\n',
  );
});

test('the id of a heading and the title of a page', () => {
  assert.equal(slug('H3_LATLNG_TO_CELL'), 'h3_latlng_to_cell');
  assert.equal(slug('Excel add-in'), 'excel-add-in');
  assert.equal(
    titleOf('Text.\n\n# Region functions\n\nMore.'),
    'Region functions',
  );
  assert.equal(titleOf('No heading.'), SITE_NAME);
});

test('the build runs from the command line', async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'h3-site-cli-'));
  const build = fileURLToPath(new URL('../site/build.ts', import.meta.url));
  const manifest = (): Promise<string> =>
    readFile(path.join(out, 'excel/manifest.xml'), 'utf8');
  try {
    // The base URL as an option. With the date of the build given, it is
    // the same site.
    const { stdout } = await run(
      process.execPath,
      [build, '--base-url', BASE_URL, out],
      { env: { ...process.env, SOURCE_DATE_EPOCH: String(EPOCH) } },
    );
    assert.match(stdout, /Built the website in .+, to be served from /);
    assert.equal(await manifest(), await read('site/excel/manifest.xml'));
    assert.equal(
      await readFile(path.join(out, 'index.html'), 'utf8'),
      await read('site/index.html'),
    );
    // Without a directory, it builds into dist/site. Without a date, the
    // date is today.
    const { SOURCE_DATE_EPOCH: __, ...undated } = process.env;
    const built = await run(process.execPath, [build], { env: undated });
    assert.match(built.stdout, /dist[\\/]site, to be served from /);
    const today = formatDate(new Date());
    const home = await readFile(
      new URL('../dist/site/index.html', import.meta.url),
      'utf8',
    );
    assert.match(home, /<p>Updated [A-Z][a-z]{2} \d{2}, \d{4}<\/p>/);
    assert.ok(home.includes(today) || formatDate(new Date()) !== today);
    // The base URL from the environment, here without a slash at its end.
    await run(process.execPath, [build, out], {
      env: { ...process.env, H3_SITE_BASE_URL: 'https://example.org/h3' },
    });
    assert.equal(await manifest(), await read('site/excel/manifest.xml'));
    // Without one, it is the address for trying the add-in.
    const { H3_SITE_BASE_URL: _, ...env } = process.env;
    await run(process.execPath, [build, out], { env });
    assert.match(
      await manifest(),
      /DefaultValue="https:\/\/localhost:3000\/excel\/functions\.json"/,
    );
  } finally {
    await rm(out, { recursive: true });
  }
});
