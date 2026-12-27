// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

/** An error to show to the person who wrote the formula. */
export class H3FunctionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'H3FunctionError';
  }
}
