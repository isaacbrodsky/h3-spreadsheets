// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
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
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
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

// Tests the website as it is built: its pages, that the links between
// them lead somewhere, and that it has the Google Sheets script.

const run = promisify(execFile);

// The date the site is built with here: Dec 28, 2026.
const EPOCH = 1798416000;
const DATE = new Date(EPOCH * 1000);

let dir = '';
const read = (file: string): Promise<string> =>
  readFile(path.join(dir, file), 'utf8');

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'h3-site-'));
  await buildSite(path.join(dir, 'site'), { date: DATE });
  await buildSheets(path.join(dir, 'sheets'));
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

test('the home page is the README, with the download', async () => {
  const html = await read('site/index.html');
  assert.ok(html.includes('<p>Updated Dec 28, 2026</p>'));
  assert.ok(
    html.includes('For Google Sheets: add <a href="sheets/Code.js" download>'),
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

test('the site has the Google Sheets script', async () => {
  for (const file of ['sheets/Code.js', 'sheets/appsscript.json']) {
    assert.equal(await read(path.join('site', file)), await read(file), file);
  }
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
    siteLink('DEVELOPMENT.md#website', HOME, PAGES),
    'https://github.com/isaacbrodsky/h3-spreadsheets/blob/main/DEVELOPMENT.md#website',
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

test('from the second title on, each heading is a level lower', () => {
  assert.equal(
    render('# A\n\n## B\n\n# C\n\n## D', HOME, PAGES),
    '<h1 id="a">A</h1>\n<h2 id="b">B</h2>\n<h2 id="c">C</h2>\n<h3 id="d">D</h3>\n',
  );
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

test('the id of a heading is made from its text alone', () => {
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

test('an image of the repository is a file of the site', () => {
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

test('links and images written as HTML go where those of Markdown do', () => {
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

test('the title of a page is text in its template', () => {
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

test('the pages are the Markdown files of the reference alone', async () => {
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
  const out = await mkdtemp(path.join(tmpdir(), 'h3-site-cli-'));
  const build = fileURLToPath(new URL('../site/build.ts', import.meta.url));
  try {
    // With the date of the build given, it is the same site.
    const { stdout } = await run(process.execPath, [build, out], {
      env: { ...process.env, SOURCE_DATE_EPOCH: String(EPOCH) },
    });
    assert.match(stdout, /Built the website in /);
    assert.equal(
      await readFile(path.join(out, 'index.html'), 'utf8'),
      await read('site/index.html'),
    );
    // Without a directory, it builds into dist/site. Without a date, the
    // date is today.
    const { SOURCE_DATE_EPOCH: _, ...env } = process.env;
    const built = await run(process.execPath, [build], { env });
    assert.match(built.stdout, /dist[\\/]site/);
    const today = formatDate(new Date());
    const home = await readFile(
      new URL('../dist/site/index.html', import.meta.url),
      'utf8',
    );
    assert.match(home, /<p>Updated [A-Z][a-z]{2} \d{2}, \d{4}<\/p>/);
    assert.ok(home.includes(today) || formatDate(new Date()) !== today);
  } finally {
    await rm(out, { recursive: true });
  }
});
