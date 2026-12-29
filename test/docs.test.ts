// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { functions, type Argument, type FunctionDef } from '../core/index.ts';
import { evaluateFormula, showResult } from './formula.ts';
import { call } from './helpers.ts';

// Checks the function reference in docs/api against the function table,
// and runs its examples.
//
// - Each function has a section headed by its name. A section whose heading
//   does not start with H3_ is not about a function.
// - The first code block of the section is its signature.
// - A block marked `formula` holds examples. A line that starts with `=` is
//   a formula, and the lines after it are its expected result: a line for
//   each row, with ` | ` between cells.
// - A result line that starts with `Error: ` is the expected error message.
// - A last line of `...` stands for more rows that are not shown.

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const docsDir = path.join(root, 'docs/api');
const PREFIX = 'H3_';
const MORE_ROWS = '...';

function signature(def: FunctionDef): string {
  const params = def.params.map((param) => {
    const name = param.repeating ? `${param.name}, ...` : param.name;
    return param.optional ? `[${name}]` : name;
  });
  return `${PREFIX}${def.name}(${params.join(', ')})`;
}

/** A code block in a page, with the text after its opening fence. */
interface Block {
  info: string;
  lines: string[];
}

/** A section of a page. Its heading is the name of a function. */
interface Section {
  name: string;
  blocks: Block[];
}

interface Example {
  formula: string;
  expected: string[];
}

/** The sections of a page: the heading, signature and examples of each. */
function parsePage(text: string): Section[] {
  const sections: Section[] = [];
  let section: Section | null = null;
  let block: Block | null = null;
  for (const line of text.split('\n')) {
    if (block) {
      if (line.startsWith('```')) {
        section?.blocks.push(block);
        block = null;
      } else {
        block.lines.push(line);
      }
    } else if (line.startsWith('```')) {
      block = { info: line.slice(3).trim(), lines: [] };
    } else if (line.startsWith('## ')) {
      section = { name: line.slice(3).trim(), blocks: [] };
      sections.push(section);
    }
  }
  return sections;
}

/** The examples of a `formula` block: each formula and its result lines. */
function parseExamples(lines: readonly string[]): Example[] {
  const examples: Example[] = [];
  for (const line of lines) {
    if (line.startsWith('=')) {
      examples.push({ formula: line, expected: [] });
    } else if (line.trim() !== '') {
      const example = examples.at(-1);
      assert.ok(example, `A result with no formula: ${line}`);
      example.expected.push(line);
    }
  }
  return examples;
}

function runFormula(formula: string): Argument {
  return evaluateFormula(formula, (name, args) => {
    assert.ok(name.startsWith(PREFIX), `Not an H3 function: ${name}`);
    return call(name.slice(PREFIX.length), ...args);
  });
}

function checkExample({ formula, expected }: Example): void {
  const [first] = expected;
  if (first?.startsWith('Error: ')) {
    assert.equal(expected.length, 1, formula);
    assert.throws(
      () => runFormula(formula),
      { message: first.slice('Error: '.length) },
      formula,
    );
    return;
  }
  const actual = showResult(runFormula(formula));
  if (expected.at(-1) === MORE_ROWS) {
    const shown = expected.slice(0, -1);
    assert.ok(actual.length > shown.length, `${formula} has no more rows`);
    assert.deepEqual(actual.slice(0, shown.length), shown, formula);
  } else {
    assert.deepEqual(actual, expected, formula);
  }
}

const documented = new Map<string, Section & { group: string }>();
for (const file of readdirSync(docsDir).filter((name) =>
  name.endsWith('.md'),
)) {
  const group = path.basename(file, '.md');
  for (const section of parsePage(
    readFileSync(path.join(docsDir, file), 'utf8'),
  )) {
    // Other sections, such as those of a page with no functions, are not
    // checked.
    if (section.name.startsWith(PREFIX)) {
      documented.set(section.name, { ...section, group });
    }
  }
}

test('every documented function is in the function table', () => {
  const names = new Set(functions.map((def) => PREFIX + def.name));
  for (const name of documented.keys()) {
    assert.ok(names.has(name), `${name} is documented but is not a function`);
  }
});

for (const def of functions) {
  const name = PREFIX + def.name;
  test(`${name} is documented and its examples give the documented results`, () => {
    const section = documented.get(name);
    assert.ok(section, `${name} has no section in docs/api`);
    assert.equal(section.group, def.group, 'It is on the page for its group');
    assert.deepEqual(section.blocks[0]?.lines, [signature(def)]);

    const examples = section.blocks
      .filter((block) => block.info === 'formula')
      .flatMap((block) => parseExamples(block.lines));
    assert.ok(examples.length, `${name} has no example`);
    examples.forEach(checkExample);
  });
}

test('the README lists every function', () => {
  const readme = readFileSync(path.join(root, 'README.md'), 'utf8');
  for (const def of functions) {
    assert.ok(
      readme.includes(`\`${PREFIX}${def.name}(`),
      `${PREFIX}${def.name} is not in the README`,
    );
  }
});

test('the H3 version badge in the README matches h3-js', () => {
  const version = readFileSync(
    path.join(root, 'node_modules/h3-js/H3_VERSION'),
    'utf8',
  ).trim();
  const readme = readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(
    readme.includes(
      `[![H3 Version](https://img.shields.io/badge/h3-v${version}-blue.svg)](https://github.com/uber/h3/releases/tag/v${version})`,
    ),
  );
});
