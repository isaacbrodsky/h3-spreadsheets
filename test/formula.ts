// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Evaluates a formula written the way the documentation shows it, such as
//
//   =H3_GRID_DISK(H3_LATLNG_TO_CELL(37.7759, -122.418, 9), 1)
//
// An argument can be a number, text in double quotes, TRUE or FALSE, a call
// to another function, or a range written as an array, with commas between
// the cells of a row and semicolons between rows: {"a", "b"; "c", "d"}.

import assert from 'node:assert/strict';
import type { Argument, Result, Value } from '../core/index.ts';

/** A part of a formula: a value, a name, or a symbol such as a comma. */
type Token =
  | { type: 'value'; value: Value }
  | { type: 'name'; value: string }
  | { type: Symbol };

type Symbol = '(' | ')' | '{' | '}' | ',' | ';' | '=';

/** Runs the function with the name used in the formula. */
export type Call = (name: string, args: Argument[]) => Result;

const SYMBOLS: readonly string[] = ['(', ')', '{', '}', ',', ';', '='];

function isSymbol(text: string): text is Symbol {
  return SYMBOLS.includes(text);
}

const TOKEN =
  /\s*(?:(-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)|"((?:[^"]|"")*)"|([A-Za-z_][A-Za-z0-9_.]*)|([(){},;=]))/y;

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.trimEnd().length) {
    const start = TOKEN.lastIndex;
    const match = TOKEN.exec(source);
    if (!match) {
      throw new Error(`Cannot read the formula at: ${source.slice(start)}`);
    }
    const [, number, text, name, symbol] = match;
    if (number !== undefined) {
      tokens.push({ type: 'value', value: Number(number) });
    } else if (text !== undefined) {
      tokens.push({ type: 'value', value: text.replaceAll('""', '"') });
    } else if (name !== undefined) {
      tokens.push({ type: 'name', value: name });
    } else if (symbol !== undefined && isSymbol(symbol)) {
      tokens.push({ type: symbol });
    }
  }
  return tokens;
}

/**
 * Evaluates a formula. `call(name, args)` runs the function with that
 * name, which is the name used in the formula.
 */
export function evaluateFormula(source: string, call: Call): Argument {
  const tokens = tokenize(source);
  let next = 0;

  function take(type?: Token['type']): Token {
    const token = tokens[next++];
    if (!token || (type && token.type !== type)) {
      throw new Error(`Expected ${type ?? 'more'} in the formula: ${source}`);
    }
    return token;
  }

  function isNext(type: Token['type']): boolean {
    return tokens[next]?.type === type;
  }

  /** Expressions with commas between them, up to a closing token. */
  function list(...closing: Token['type'][]): Argument[] {
    const items: Argument[] = [];
    while (!closing.some(isNext)) {
      if (items.length) {
        take(',');
      }
      items.push(expression());
    }
    return items;
  }

  /** A row of a range that is written as an array. */
  function row(): Value[] {
    return list(';', '}').map((cell) => {
      // A cell of a range is a value, not another range.
      assert.ok(cell !== undefined && typeof cell !== 'object');
      return cell;
    });
  }

  function expression(): Argument {
    const token = take();
    switch (token.type) {
      case 'value':
        return token.value;
      case 'name': {
        if (token.value === 'TRUE' || token.value === 'FALSE') {
          return token.value === 'TRUE';
        }
        take('(');
        const args = list(')');
        take(')');
        return call(token.value, args);
      }
      case '{': {
        const rows = [row()];
        while (isNext(';')) {
          take(';');
          rows.push(row());
        }
        take('}');
        return rows;
      }
      default:
        throw new Error(`Unexpected ${token.type} in the formula: ${source}`);
    }
  }

  take('=');
  const result = expression();
  if (next !== tokens.length) {
    throw new Error(`Unexpected text after the formula: ${source}`);
  }
  return result;
}

function showValue(value: Value | null): string {
  return typeof value === 'boolean'
    ? String(value).toUpperCase()
    : String(value);
}

/**
 * Shows a result the way the documentation does: a line for each row, with
 * ` | ` between the cells of a row. A blank result has no lines.
 */
export function showResult(result: Argument): string[] {
  if (result === '') {
    return [];
  }
  // A range is the only argument that is an object.
  const rows =
    typeof result === 'object' && result !== null ? result : [[result ?? null]];
  return rows.map((row) => row.map(showValue).join(' | '));
}
