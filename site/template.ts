// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// The HTML around the content of each page of the website.

import { SITE_NAME } from './render.ts';

/** A link in the navigation of the site. */
export interface NavLink {
  /** The path of the page in the site. */
  output: string;
  title: string;
}

/**
 * A page of the site. `root` is the path from the page to the top of the
 * site, such as `../`, so that the site works at any address.
 */
export function template({
  title,
  root,
  nav,
  body,
}: {
  title: string;
  root: string;
  nav: readonly NavLink[];
  body: string;
}): string {
  const links = nav
    .map((link) => `<a href="${root}${link.output}">${link.title}</a>`)
    .join('\n        ');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} - ${SITE_NAME}</title>
    <link rel="stylesheet" href="${root}style.css" />
  </head>
  <body>
    <header>
      <nav>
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

/** The downloads at the top of the home page. */
export function downloads(version: string): string {
  return `<aside>
  <p>Version ${version}, built from the source of this site:</p>
  <ul>
    <li><a href="sheets/Code.js" download>Code.js</a>, the script for Google Sheets</li>
    <li><a href="excel/manifest.xml" download>manifest.xml</a>, the manifest of the Excel add-in, whose files are served from this site</li>
  </ul>
</aside>
`;
}
