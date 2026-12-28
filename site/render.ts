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
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
    .replace(/ /g, '-');
}

function isLink(token: Token): token is Tokens.Link {
  return token.type === 'link';
}

function isImage(token: Token): token is Tokens.Image {
  return token.type === 'image';
}

function isHtml(token: Token): token is Tokens.HTML | Tokens.Tag {
  return token.type === 'html';
}

function isParagraph(token: Token): token is Tokens.Paragraph {
  return token.type === 'paragraph';
}

function isHeading(token: Token): token is Tokens.Heading {
  return token.type === 'heading';
}

function isTitle(token: Token): token is Tokens.Heading {
  return isHeading(token) && token.depth === 1;
}

function isText(
  token: Token,
): token is Tokens.Text | Tokens.Codespan | Tokens.Escape {
  return ['text', 'codespan', 'escape'].includes(token.type);
}

/** The text of inline Markdown, without its markup. */
function textOf(tokens: readonly Token[]): string {
  return tokens
    .map((token) =>
      isImage(token)
        ? ''
        : 'tokens' in token && token.tokens
          ? textOf(token.tokens)
          : isText(token)
            ? token.text
            : '',
    )
    .join('');
}

/** The title of a Markdown file: its first heading. */
export function titleOf(markdown: string): string {
  const title = new Marked().lexer(markdown).find(isTitle);
  return title ? textOf(title.tokens) : SITE_NAME;
}

const ADDRESS = /^([a-z][a-z0-9+.-]*:|\/\/|#)/i;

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
  if (ADDRESS.test(href)) {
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

/** Whether inline Markdown is only images from other sites, as badges are. */
function isBadges(tokens: readonly Token[]): boolean {
  return tokens.every((token) =>
    isImage(token)
      ? /^(https?:)?\/\//i.test(token.href)
      : isLink(token)
        ? isBadges(token.tokens)
        : token.raw.trim() === '',
  );
}

/**
 * The HTML of a Markdown file, for its page of the site. The images of the
 * page that are files of the repository are added to `images`, by their
 * paths in the repository.
 *
 * A page has one `<h1>`, so from the second `#` heading on, each heading is
 * a level lower. A paragraph of badges is left out, so that the page loads
 * nothing from other sites.
 */
export function render(
  markdown: string,
  from: Page,
  pages: readonly Page[],
  images = new Set<string>(),
): string {
  const ids = new Set<string>();
  let titles = 0;
  // The site has an image of the repository at its path in the repository.
  const image = (src: string): string => {
    if (ADDRESS.test(src)) {
      return src;
    }
    const file = path.posix.join(path.posix.dirname(from.source), src);
    if (file.startsWith('../')) {
      throw new Error(`${from.source} has an image outside the repository`);
    }
    images.add(file);
    return path.posix.relative(path.posix.dirname(from.output), file);
  };
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const base = slug(textOf(tokens));
        let id = base;
        for (let n = 1; ids.has(id); n++) {
          id = `${base}-${n}`;
        }
        ids.add(id);
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
    },
  });
  const tokens = marked
    .lexer(markdown)
    .filter((token) => !(isParagraph(token) && isBadges(token.tokens)));
  marked.walkTokens(tokens, (token) => {
    if (isLink(token)) {
      token.href = siteLink(token.href, from, pages);
    } else if (isHeading(token)) {
      if (token.depth === 1) {
        titles++;
      }
      if (titles > 1) {
        token.depth++;
      }
    } else if (isImage(token)) {
      token.href = image(token.href);
    } else if (isHtml(token)) {
      token.text = token.text
        .replace(
          /(<a\s[^>]*?\bhref=")([^"]*)/gi,
          (_, tag: string, href: string) => tag + siteLink(href, from, pages),
        )
        .replace(
          /(<img\s[^>]*?\bsrc=")([^"]*)/gi,
          (_, tag: string, src: string) => tag + image(src),
        );
    }
  });
  // A wide table scrolls in its own box.
  return marked
    .parser(tokens)
    .replace(/<table>/g, '<div class="table"><table>')
    .replace(/<\/table>/g, '</table></div>');
}
