# Development

You need [Node.js](https://nodejs.org/) 22.18 or later.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets` and the Excel add-in to `dist/excel`.

# Types

```bash
npm run typecheck
npm run type-coverage
```

- `npm run typecheck` checks the code twice. The second check, with `tsconfig.shipped.json`, is of the code that goes into the scripts, against the library of ES2019 alone. The build converts newer syntax for the hosts of the scripts, but it cannot convert a call to a newer method, such as `Array.prototype.at`, so this check fails on one.
- `npm run type-coverage` fails if anything in the checked code is of type `any`, or is a type assertion. Coverage is 100%.

Define a function with `define`, from [core/definition.ts](core/definition.ts). It types the implementation's arguments from the parameters (text for a `cell`, a number or `undefined` for an optional `res`, and so on) and its result from the shape of the result.

The code has only syntax that can be removed to leave plain JavaScript (same as Node's requirements for typed code): no enums, namespaces or parameter properties. Imports name the `.ts` file.

The Google Sheets script is `Code.js`, which is h3-js and the core library in one bundle followed by a function for each formula, and the `appsscript.json` manifest. The tests load that built file into a JavaScript context without the globals of a browser or of Node, as Apps Script is.

Each run of the test workflow has the built packages as artifacts, `h3-sheets` and `h3-excel`. Publishing a release attaches them to the release: the Google Sheets script as a zip file and as `Code.js` alone, and the Excel add-in as a zip file. The release's tag must be `v` followed by the version in `package.json`.

If the repository is public, the release workflow also attests where the files were built. Check a file with `gh attestation verify`.

`npm run coverage` runs the tests with a coverage report, fails if coverage is below 100%, and writes the coverage data to `lcov.info`. The test workflow shows the report on the summary page of each run and uploads `lcov.info` as the `coverage` artifact. It also uploads to [Codecov](https://codecov.io/), with the repository's `CODECOV_TOKEN` secret.

The source is in these directories:

| Directory              | Contents                                                                                                                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [functions](functions) | The function definitions, one file for each part of the H3 API. Each definition has the function's name, parameters and help text along with its implementation, so that the same table can drive both spreadsheets. |
| [core](core)           | Checks and converts arguments, applies a function to ranges, and reports errors.                                                                                                                                     |
| [sheets](sheets)       | Generates the Google Sheets script from the definitions.                                                                                                                                                             |
| [excel](excel)         | Generates the Excel add-in from the definitions.                                                                                                                                                                     |
| [build](build)         | What the two builds share.                                                                                                                                                                                           |
| [site](site)           | Builds the website.                                                                                                                                                                                                  |

`npm run format` formats the source with [Prettier](https://prettier.io/).

# Excel add-in

`dist/excel` has the four files of the add-in:

- `manifest.xml` tells Excel where the other files are, and that the functions are in the namespace `H3GEO`.
- `functions.js` is h3-js and the core library in one bundle, followed by the function that Excel calls for each formula.
- `functions.json` describes each function to Excel: its name, its parameters and its help text.
- `functions.html` is a page that loads `functions.js`, for where Excel runs functions in a web page.

`functions.html` loads Microsoft's custom functions runtime, `custom-functions-runtime.js`, from Microsoft's CDN. Do not copy that file into the repository.

Excel loads the last three from a web server over HTTPS, at the address in the manifest. The build writes that address into the manifest:

```bash
npm run build:excel -- --base-url https://example.com/h3/
```

Without `--base-url` the address is `https://localhost:3000/`, for a server on the same computer. In the workflows, the address comes from the repository variable `EXCEL_BASE_URL`, so set that variable to where releases are hosted for the attached add-in to be usable as it is.

To try the add-in, serve `dist/excel` at that address and [sideload](https://learn.microsoft.com/office/dev/add-ins/testing/test-debug-office-add-ins#sideload-an-office-add-in-for-testing) `manifest.xml`.

The tests load the built `functions.js` with a stand-in for the `CustomFunctions` object that Excel provides, and call the functions as the Excel documentation says Excel calls them. The tests here do not invoke Excel.

# Website

`npm run build:site` writes the website to `dist/site`:

- The README is the home page, with links to download the packages.
- Each file of the function reference in `docs/api` is a page.
- `sheets/` has the built Google Sheets script and `excel/` has the built Excel add-in (written by `npm run build`).

The Excel add-in in the site is served by the site, so the build needs the address of the site for the add-in's manifest:

```bash
npm run build:site -- --base-url https://example.com/h3/
```

The `pages` workflow builds the site and publishes it with [GitHub Pages](https://docs.github.com/pages) when a version tag such as `v1.2.3` is pushed, or when it is run manually. It takes the address from GitHub Pages.

The code that builds the site is in [site](site). It renders the Markdown with [marked](https://marked.js.org/). A link to a file that is a page goes to that page, and a link to any other file of the repository goes to the file on GitHub.

# Updating h3-js

When you change the version of h3-js in `package.json`, update the H3 version in three places:

- the constant in [functions/miscellaneous.ts](functions/miscellaneous.ts) that `H3_VERSION()` returns
- the `H3_VERSION` example in [docs/api/miscellaneous.md](docs/api/miscellaneous.md)
- the H3 version badge in the README

The version is a constant here because h3-js does not export it. Note: the three above are checked in tests.
