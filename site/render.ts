// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Turns the Markdown files of the repository into pages of the website.

import path from 'node:path';
import { Marked, type Token, type Tokens } from 'marked';
import { REPOSITORY } from '../build/bundle.ts';

/** The name of the site, and the title of a page that has no heading. */
export const SITE_NAME = 'H3 for spreadsheets';

/** A page of the site, and the Markdown file it is made from. */
export interface Page {
  /** The Markdown file, by its path in the repository. */
  source: string;
  /** The page, by its path in the site. */
  output: string;
}

/** The id of a heading, made the way GitHub makes it, so links still work. */
export function slug(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^\w\- ]/g, '')
    .replace(/ /g, '-');
}

/** The title of a Markdown file: its first heading. */
export function titleOf(markdown: string): string {
  return /^# (.+)$/m.exec(markdown)?.[1] ?? SITE_NAME;
}

/**
 * Where a link in a Markdown file goes to from its page of the site.
 * A link to a file that is a page goes to that page. A link to any other
 * file of the repository goes to the file on GitHub.
 */
export function siteLink(
  href: string,
  from: Page,
  pages: readonly Page[],
): string {
  if (/^([a-z][a-z0-9+.-]*:|#)/i.test(href)) {
    return href;
  }
  const at = href.indexOf('#');
  const file = at < 0 ? href : href.slice(0, at);
  const fragment = at < 0 ? '' : href.slice(at);
  const source = path.posix.join(path.posix.dirname(from.source), file);
  const page = pages.find((other) => other.source === source);
  return page
    ? path.posix.relative(path.posix.dirname(from.output), page.output) +
        fragment
    : `${REPOSITORY}/blob/main/${source}${fragment}`;
}

function isLink(token: Token): token is Tokens.Link {
  return token.type === 'link';
}

/** The HTML of a Markdown file, for its page of the site. */
export function render(
  markdown: string,
  from: Page,
  pages: readonly Page[],
): string {
  const marked = new Marked({
    async: false,
    walkTokens(token) {
      if (isLink(token)) {
        token.href = siteLink(token.href, from, pages);
      }
    },
    renderer: {
      heading({ tokens, depth, text }) {
        const html = this.parser.parseInline(tokens);
        return `<h${depth} id="${slug(text)}">${html}</h${depth}>\n`;
      },
    },
  });
  return marked.parse(markdown, { async: false });
}
