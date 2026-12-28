// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

/** An error whose message is shown to the user of the spreadsheet. */
export class H3FunctionError extends Error {
  override name = 'H3FunctionError';
}
