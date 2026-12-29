// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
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
import { template } from '../site/template.ts';
import { runBuild } from './cli.ts';

// Tests the built website: its pages, the links between them, the Google
// Sheets script and the Excel add-in.

const BASE_URL = 'https://example.org/h3/';

// The build date used in these tests: Dec 28, 2026.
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
    assert.equal(html.match(/<h1[ >]/g)?.length, 1, page.output);
    assert.deepEqual(html.match(/<a [^>]*aria-current="page"/g), [
      `<a href="${page.output === 'index.html' ? '' : '../'}${page.output}" aria-current="page"`,
    ]);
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
  assert.ok(
    html.includes('For LibreOffice: install the .oxt file from the <a'),
  );
  assert.ok(html.includes('<h1 id="h3-spreadsheets">h3-spreadsheets</h1>'));
  assert.ok(html.includes('<h2 id="google-sheets">Google Sheets</h2>'));
  assert.ok(html.includes('<h3 id="indexing">Indexing</h3>'));
  assert.ok(html.includes('<div class="table"><table>'));
  assert.ok(html.includes('<nav aria-label="Pages">'));
  assert.ok(html.includes('<a href="reference/indexing.html">'));
  // Only the home page has the downloads.
  assert.ok(html.includes('<div class="downloads">'));
  assert.ok(
    !(await read('site/reference/indexing.html')).includes('downloads'),
  );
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

test('every link within the site leads to a file and a heading in it', async () => {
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
    'sheets/LICENSE',
    'sheets/NOTICE',
    'excel/LICENSE',
    'excel/NOTICE',
  ]) {
    assert.equal(await read(path.join('site', file)), await read(file), file);
  }
  // The add-in's files are in the excel directory of the site.
  assert.match(
    await read('site/excel/manifest.xml'),
    /DefaultValue="https:\/\/example\.org\/h3\/excel\/functions\.json"/,
  );
  assert.match(await read('site/style.css'), /color-scheme/);
  assert.equal(await read('site/LICENSE'), await read('sheets/LICENSE'));
  assert.equal(await read('site/NOTICE'), await read('sheets/NOTICE'));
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

test('a link to another file in the repository goes to GitHub', () => {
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

test('Markdown is rendered with links and heading ids for the site', () => {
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
  assert.equal(slug('Updating h3-js'), 'updating-h3-js');
  assert.equal(slug('Ünï côdé'), 'ünï-côdé');
  assert.equal(
    titleOf('Text.\n\n# Region functions\n\nMore.'),
    'Region functions',
  );
  assert.equal(titleOf('No heading.'), SITE_NAME);
  assert.equal(titleOf('```\n# Not a title\n```\n\n# The title'), 'The title');
  assert.equal(titleOf('# The `code` & [more](more.md)'), 'The code & more');
});

test('after the first title, each heading is a level lower', () => {
  assert.equal(
    render('# A\n\n## B\n\n# C\n\n## D', HOME, PAGES),
    '<h1 id="a">A</h1>\n<h2 id="b">B</h2>\n<h2 id="c">C</h2>\n<h3 id="d">D</h3>\n',
  );
});

test('a paragraph of badges is removed', () => {
  assert.equal(
    render(
      '# A\n\n' +
        '[![a](https://example.org/a.svg)](LICENSE)\n' +
        '![b](//example.org/b.svg)\n\n' +
        'Text ![c](https://example.org/c.svg)',
      HOME,
      PAGES,
    ),
    '<h1 id="a">A</h1>\n<p>Text <img src="https://example.org/c.svg" alt="c"></p>\n',
  );
});

test('the pages load nothing from other sites', async () => {
  for (const page of await sitePages()) {
    const html = await read(path.join('site', page.output));
    const loaded = [
      ...html.matchAll(/<[^>]+\ssrc(?:set)?="([^"]*)"/g),
      ...html.matchAll(/<link\s[^>]*\shref="([^"]*)"/g),
    ].map((match) => match[1] ?? '');
    assert.ok(loaded.length > 0, page.output);
    for (const address of loaded) {
      assert.doesNotMatch(address, /^([a-z][a-z0-9+.-]*:|\/\/)/i, page.output);
    }
  }
});

test('a table is in a box that scrolls', () => {
  assert.equal(
    render('| A |\n| - |\n| 1 |', HOME, PAGES),
    '<div class="table"><table>\n<thead>\n<tr>\n<th>A</th>\n</tr>\n</thead>\n' +
      '<tbody><tr>\n<td>1</td>\n</tr>\n</tbody></table></div>\n',
  );
});

test('headings with the same text have different ids', () => {
  assert.equal(
    render('## Same\n\n## Same\n\n## Same', HOME, PAGES),
    '<h2 id="same">Same</h2>\n<h2 id="same-1">Same</h2>\n<h2 id="same-2">Same</h2>\n',
  );
});

test('the id of a heading uses only its text', () => {
  assert.equal(
    render(
      '## [Regions](docs/api/regions.md) \\* ![new](new.png) <b>now</b>',
      HOME,
      PAGES,
    ),
    '<h2 id="regions---now"><a href="reference/regions.html">Regions</a> * ' +
      '<img src="new.png" alt="new"> <b>now</b></h2>\n',
  );
});

test('an image from the repository is copied to the site', () => {
  const images = new Set<string>();
  assert.equal(
    render(
      '![a](docs/a.png) ![b](https://example.org/b.png)',
      HOME,
      PAGES,
      images,
    ),
    '<p><img src="docs/a.png" alt="a"> <img src="https://example.org/b.png" alt="b"></p>\n',
  );
  assert.equal(
    render('![c](img/c.png)', INDEXING, PAGES, images),
    '<p><img src="../docs/api/img/c.png" alt="c"></p>\n',
  );
  assert.deepEqual([...images], ['docs/a.png', 'docs/api/img/c.png']);
  assert.throws(
    () => render('![d](../d.png)', HOME, PAGES),
    /^Error: README\.md has an image outside the repository/,
  );
});

test('links and images written as HTML are converted like Markdown ones', () => {
  const images = new Set<string>();
  assert.equal(
    render(
      '<p><a class="x" href="docs/api/regions.md#a">Regions</a> ' +
        '<img alt="" src="docs/a.png"></p>\n\n' +
        'Text <a href="LICENSE">here</a>.',
      HOME,
      PAGES,
      images,
    ),
    '<p><a class="x" href="reference/regions.html#a">Regions</a> ' +
      '<img alt="" src="docs/a.png"></p>' +
      '<p>Text <a href="https://github.com/isaacbrodsky/h3-spreadsheets/blob/main/LICENSE">here</a>.</p>\n',
  );
  assert.deepEqual([...images], ['docs/a.png']);
});

test('the template escapes the title of a page', () => {
  const html = template({
    title: 'A & B <i>',
    output: 'b.html',
    root: '',
    nav: [{ output: 'a.html', title: '"A" & B <i>' }],
    body: '',
  });
  assert.ok(html.includes(`<title>A &amp; B &lt;i&gt; - ${SITE_NAME}</title>`));
  assert.ok(
    html.includes('<a href="a.html">&quot;A&quot; &amp; B &lt;i&gt;</a>'),
  );
});

test('only the Markdown files in the reference become pages', async () => {
  const repository = await mkdtemp(path.join(tmpdir(), 'h3-site-pages-'));
  try {
    await mkdir(path.join(repository, 'docs/api/img'), { recursive: true });
    await writeFile(path.join(repository, 'README.md'), '# Home');
    await writeFile(
      path.join(repository, 'docs/api/one.md'),
      '# One\n\n![a](img/a.png)',
    );
    await writeFile(path.join(repository, 'docs/api/img/a.png'), 'image');
    await writeFile(path.join(repository, 'docs/api/notes.txt'), '');
    assert.deepEqual(await sitePages(repository), [
      { source: 'README.md', output: 'index.html' },
      { source: 'docs/api/one.md', output: 'reference/one.html' },
    ]);
    const out = path.join(repository, 'out');
    await buildSite(out, { repository });
    assert.match(
      await readFile(path.join(out, 'reference/one.html'), 'utf8'),
      /<img src="\.\.\/docs\/api\/img\/a\.png" alt="a">/,
    );
    assert.equal(
      await readFile(path.join(out, 'docs/api/img/a.png'), 'utf8'),
      'image',
    );
  } finally {
    await rm(repository, { recursive: true });
  }
});

test('the build runs from the command line', async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'h3-site-cli-'));
  const out = path.join(cwd, 'out');
  const manifest = (): Promise<string> =>
    readFile(path.join(out, 'excel/manifest.xml'), 'utf8');
  try {
    // With the same base URL and build date, the site is the same.
    const stdout = await runBuild(
      'site/build.ts',
      ['--base-url', BASE_URL, out],
      cwd,
      { SOURCE_DATE_EPOCH: String(EPOCH) },
    );
    assert.match(stdout, /Built the website in .+ \(base URL: /);
    assert.equal(await manifest(), await read('site/excel/manifest.xml'));
    assert.equal(
      await readFile(path.join(out, 'index.html'), 'utf8'),
      await read('site/index.html'),
    );
    // The base URL can come from the environment, and needs no final slash.
    await runBuild('site/build.ts', [out], cwd, {
      H3_SITE_BASE_URL: 'https://example.org/h3',
    });
    assert.equal(await manifest(), await read('site/excel/manifest.xml'));
    // The default directory is dist/site and the default base URL is
    // localhost. The default date is today, which can change while the site
    // is built.
    const before = formatDate(new Date());
    const built = await runBuild('site/build.ts', [], cwd);
    const after = formatDate(new Date());
    assert.match(built, /dist[\\/]site \(base URL: /);
    assert.match(
      await readFile(path.join(cwd, 'dist/site/excel/manifest.xml'), 'utf8'),
      /DefaultValue="https:\/\/localhost:3000\/excel\/functions\.json"/,
    );
    const home = await readFile(path.join(cwd, 'dist/site/index.html'), 'utf8');
    assert.ok(
      [before, after].some((date) => home.includes(`<p>Updated ${date}</p>`)),
    );
  } finally {
    await rm(cwd, { recursive: true });
  }
});
