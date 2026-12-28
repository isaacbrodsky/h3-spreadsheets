# Development

You need [Node.js](https://nodejs.org/) 22.18 or later.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets`.

# Checks

```bash
npm run typecheck
npm run type-coverage
npm run coverage
npm run format
```

- `npm run typecheck` runs two checks: all the code, then only the code that goes into the script (with `tsconfig.shipped.json`), against the ES2019 library alone. The second check catches a call to a method newer than ES2019, such as `Array.prototype.at`, which the build cannot convert.
- `npm run type-coverage` fails if anything in the checked code has type `any` or is a type assertion.
- `npm run coverage` runs the tests, prints a coverage report, fails if coverage is below 100% and writes `lcov.info`.
- `npm run format` formats the code with [Prettier](https://prettier.io/).

The test workflow runs these checks. It adds the coverage report to the summary of each run, uploads `lcov.info` as the `coverage` artifact and sends it to [Codecov](https://codecov.io/), which needs the repository's `CODECOV_TOKEN` secret.

# Code

| Directory              | Contents                                                                                                                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [functions](functions) | The function definitions (name, parameters, help text and implementation), one file for each section of the H3 API, and the geometry code they share. The spreadsheet functions are generated from them. |
| [core](core)           | Checks and converts arguments, applies a function to ranges, and reports errors.                                                                                                                         |
| [sheets](sheets)       | Generates the Google Sheets script from the definitions.                                                                                                                                                 |
| [build](build)         | Code shared by the builds.                                                                                                                                                                               |
| [site](site)           | Builds the website.                                                                                                                                                                                      |
| [docs/api](docs/api)   | The function reference.                                                                                                                                                                                  |
| [test](test)           | The tests.                                                                                                                                                                                               |

Define a function with `define`, from [core/definition.ts](core/definition.ts). It types the implementation's arguments from the parameters (text for a `cell`, a number or `undefined` for an optional `res`, and so on) and its result from the shape of the result.

The code has only syntax that can be removed to leave plain JavaScript (same as Node's requirements for typed code): no enums, namespaces or parameter properties. Imports include the `.ts` extension.

# Google Sheets script

`dist/sheets` has two files:

- `Code.js` is h3-js and the core library in one bundle, followed by a function for each formula.
- `appsscript.json` is the Apps Script manifest.

The tests load the built `Code.js` into a JavaScript context with no browser or Node globals, like Apps Script.

# Releases

To release, publish a GitHub release whose tag is `v` followed by the version in `package.json`, such as `v0.1.0`. The release workflow builds the Google Sheets script and attaches it to the release, as a zip file and as `Code.js` alone.

The test workflow also uploads the built script on each run, as the artifact `h3-sheets`.

If the repository is public, the release workflow also attests where the files were built. Check a file with `gh attestation verify`.

# Website

`npm run build:site` writes the website to `dist/site`:

- The home page is the README, with a link to download the Google Sheets script.
- Each file in `docs/api` becomes a page of the function reference.
- `sheets/` has the built Google Sheets script (written by `npm run build`).

The `pages` workflow builds the site and publishes it with [GitHub Pages](https://docs.github.com/pages) when a version tag such as `v1.2.3` is pushed, or when it is run manually.

The code that builds the site is in [site](site). It renders the Markdown with [marked](https://marked.js.org/). A link to a file that is a page becomes a link to that page, and a link to any other file in the repository goes to the file on GitHub.

# Updating h3-js

When you change the version of h3-js in `package.json`, update the H3 version in three places:

- the constant in [functions/miscellaneous.ts](functions/miscellaneous.ts) that `H3_VERSION()` returns
- the `H3_VERSION` example in [docs/api/miscellaneous.md](docs/api/miscellaneous.md)
- the H3 version badge in the README

The version is a constant here because h3-js does not export it. Note: the three above are checked in tests.
