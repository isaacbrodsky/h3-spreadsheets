// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

/**
 * The number of rows a result will have, or 0 if it cannot be found, in
 * which case the function itself reports what is wrong.
 */
export function sizeOr0(find: () => number): number {
  try {
    return find();
  } catch {
    return 0;
  }
}
