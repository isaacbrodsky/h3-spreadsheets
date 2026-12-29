// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import {
  create,
  type Argument,
  type CellValue,
  type Result,
  type Value,
} from '../core/index.ts';

const runtime = create({ prefix: 'H3_' });

// The tests of the LibreOffice extension run the calls that these tests make
// again, in Python, and compare the results. With H3_RECORD_CALLS set to a
// directory, each call is written to a file there.
const recordDir = process.env['H3_RECORD_CALLS'];

function record(name: string, args: Argument[], result: Result | null): void {
  if (recordDir) {
    const line = JSON.stringify({
      name,
      // JSON has no undefined, which is an argument that is omitted. Calc has
      // no null, which is a blank cell in Excel.
      args: args.map((arg) =>
        arg === undefined ? { omitted: true } : (arg ?? ''),
      ),
      result,
    });
    appendFileSync(path.join(recordDir, `${process.pid}.jsonl`), `${line}\n`);
  }
}

/** Calls a function as a formula would, by its name without the prefix. */
export function call(name: string, ...args: Argument[]): Result {
  let result: Result | null = null;
  try {
    result = runtime.call(name, args);
    return result;
  } finally {
    // The result is null if the call failed.
    record(name, args, result);
  }
}

/** Calls a function that returns rows, and returns the rows. */
export function rows(name: string, ...args: Argument[]): Value[][] {
  const result = call(name, ...args);
  assert.ok(Array.isArray(result), `${name} did not return rows`);
  return result;
}

/** Calls a function that returns one column, and returns its values. */
export function values(name: string, ...args: Argument[]): Value[] {
  return rows(name, ...args).map((row) => {
    const [value] = row;
    assert.ok(row.length === 1 && value !== undefined);
    return value;
  });
}

/** Calls a function and returns its result, which must be text. */
export function text(name: string, ...args: Argument[]): string {
  const result = call(name, ...args);
  assert.ok(typeof result === 'string', `${name} did not return text`);
  return result;
}

/** Calls a function and returns its result, which must be a number. */
export function number(name: string, ...args: Argument[]): number {
  const result = call(name, ...args);
  assert.ok(typeof result === 'number', `${name} did not return a number`);
  return result;
}

/** A value that must be an array, such as one read from JSON. */
export function list(value: unknown): unknown[] {
  assert.ok(Array.isArray(value));
  const items: unknown[] = value;
  return items;
}

/** A GeoJSON geometry read from text, with its type and coordinates. */
export function geometry(json: string): {
  type: unknown;
  coordinates: unknown;
} {
  const value: unknown = JSON.parse(json);
  assert.ok(typeof value === 'object' && value !== null);
  assert.ok('type' in value && 'coordinates' in value);
  return { type: value.type, coordinates: value.coordinates };
}

/** Asserts that a call fails with exactly this message. */
export function assertFails(
  message: string | RegExp,
  name: string,
  ...args: Argument[]
): void {
  assert.throws(() => call(name, ...args), { message });
}

/** Makes a range of one column from values. */
export function column(...cells: CellValue[]): CellValue[][] {
  return cells.map((cell) => [cell]);
}

export const CELL = '8928308280fffff';
