# Development

You need [Node.js](https://nodejs.org/) 22.18 or later. The workflows build with the version in `.nvmrc`, and test on 22.18, 22, 24 and 26.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets`.

# Types

```bash
npm run typecheck
npm run type-coverage
```

- `npm run typecheck` checks the code twice. The second check, with `tsconfig.shipped.json`, is of the code that goes into the scripts, against the library of ES2019 alone. The build converts newer syntax for the hosts of the scripts, but it cannot convert a call to a newer method, such as `Array.prototype.at`, so this check fails on one.
- `npm run type-coverage` fails if anything in the checked code is of type `any`, or is a type assertion. Coverage is 100%.

A function is written with `define`, in [core/definition.ts](core/definition.ts). It gives the implementation its arguments as the parameters call for: text for an `index`, a number or `undefined` for an optional `res`, and so on. The result must be what the shape of the result calls for.

The code has only syntax that can be removed to leave plain JavaScript (same as Node's requirements for typed code): no enums, namespaces or parameter properties. Imports name the `.ts` file.

The Google Sheets script is `Code.js`, which is h3-js and the core library in one bundle followed by a function for each formula, and the `appsscript.json` manifest. The build writes them to `dist/sheets`, with `LICENSE` and `NOTICE`. The tests load that built file into a JavaScript context without the globals of a browser or of Node, as Apps Script is.

Each run of the test workflow has the built script as an artifact, `h3-sheets`. Publishing a release attaches it to the release, as a zip file and as `Code.js` alone. The release's tag must be `v` followed by the version in `package.json`. If the repository is public, the release workflow also attests where the files were built. Check a file with `gh attestation verify`.

`npm run coverage` runs the tests with a coverage report, fails if coverage is below 100%, and writes the coverage data to `lcov.info`. The test workflow shows the report on the summary page of each run and uploads `lcov.info` as the `coverage` artifact. It also uploads to [Codecov](https://codecov.io/), with the repository's `CODECOV_TOKEN` secret.

The source is in these directories:

| Directory              | Contents                                                                                                                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [functions](functions) | The function definitions, one file for each part of the H3 API. Each definition has the function's name, parameters and help text along with its implementation, so that the same table can drive both spreadsheets. |
| [core](core)           | Checks and converts arguments, applies a function to ranges, and reports errors.                                                                                                                                     |
| [sheets](sheets)       | Generates the Google Sheets script from the definitions.                                                                                                                                                             |
| [build](build)         | What the builds share.                                                                                                                                                                                               |
| [site](site)           | Builds the website.                                                                                                                                                                                                  |

`npm run format` formats the source with [Prettier](https://prettier.io/).

# Website

`npm run build:site` writes the website to `dist/site`:

- The README is the home page, with a link to download the Google Sheets script.
- Each file of the function reference in `docs/api` is a page.
- `sheets/` has the built Google Sheets script (written by `npm run build`).

The `pages` workflow builds the site and publishes it with [GitHub Pages](https://docs.github.com/pages) when a version tag such as `v1.2.3` is pushed, or when it is run manually. For the workflow to work, turn on GitHub Pages for the repository with GitHub Actions as its source, under Settings > Pages, and allow `v*` tags to deploy to the `github-pages` environment, under Settings > Environments.

The code that builds the site is in [site](site). It renders the Markdown with [marked](https://marked.js.org/). A link to a file that is a page goes to that page, and a link to any other file of the repository goes to the file on GitHub.

# Updating h3-js

When you change the version of h3-js in `package.json`, update the H3 version in three places:

- the constant in [functions/miscellaneous.ts](functions/miscellaneous.ts) that `H3_VERSION()` returns
- the `H3_VERSION` example in [docs/api/miscellaneous.md](docs/api/miscellaneous.md)
- the H3 version badge in the README

The version is a constant here because h3-js does not export it. Note: the three above are checked in tests.
