// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The HTML shared by every page of the website.

import { REPOSITORY } from '../build/bundle.ts';
import { SITE_NAME } from './render.ts';

/** A navigation link. */
export interface NavLink {
  /** The path of the page in the site. */
  output: string;
  title: string;
}

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders a page. `output` is its path in the site, and `root` is the path
 * from the page to the top of the site, such as `../`, so that the site
 * works at any address.
 */
export function template({
  title,
  output,
  root,
  nav,
  body,
}: {
  title: string;
  output: string;
  root: string;
  nav: readonly NavLink[];
  body: string;
}): string {
  const links = nav
    .map((link) => {
      const current = link.output === output ? ' aria-current="page"' : '';
      return `<a href="${root}${link.output}"${current}>${escape(link.title)}</a>`;
    })
    .join('\n        ');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escape(title)} - ${SITE_NAME}</title>
    <link rel="stylesheet" href="${root}style.css" />
  </head>
  <body>
    <header>
      <nav aria-label="Pages">
        ${links}
      </nav>
    </header>
    <main>
${body}
    </main>
  </body>
</html>
`;
}

/** Renders the download box at the top of the home page. */
export function downloads(updated: string): string {
  return `<div class="downloads">
  <ul>
    <li>For Google Sheets: add <a href="sheets/Code.js" download>Code.js</a> to a script file under Extensions &gt; Apps Script in your spreadsheet.</li>
    <li>For Excel: sideload <a href="excel/manifest.xml" download>manifest.xml</a>.</li>
    <li>For LibreOffice: install the .oxt file from the <a href="${REPOSITORY}/releases/latest">latest release</a>.</li>
  </ul>
  <p>Updated ${updated}</p>
</div>
`;
}
