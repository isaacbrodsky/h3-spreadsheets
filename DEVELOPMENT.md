# Development

You need [Node.js](https://nodejs.org/) 22 or later.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets`: `Code.js`, which is h3-js and the core library in one bundle followed by a function for each formula, and the `appsscript.json` manifest. The tests load that built file into a JavaScript context without the globals of a browser or of Node, as Apps Script is.

Each run of the test workflow has the built script as an artifact, `h3-sheets`. Publishing a release attaches it to the release, as a zip file and as `Code.js` alone. The release's tag must be `v` followed by the version in `package.json`.

`npm run coverage` runs the tests with a coverage report, and writes the coverage data to `lcov.info`. The test workflow shows the report on the summary page of each run and uploads `lcov.info` as the `coverage` artifact. It also uploads to [Codecov](https://codecov.io/), with the repository's `CODECOV_TOKEN` secret.

The functions are defined in [functions](functions), one file for each part of the H3 API. Each definition has the function's name, parameters and help text along with its implementation, so that the same table can drive both spreadsheets. [sheets](sheets) generates the Google Sheets script from it. [core](core) checks and converts arguments, applies a function to ranges, and reports errors.

`npm run format` formats the source with [Prettier](https://prettier.io/).

# Updating h3-js

`H3_VERSION()` returns the version of the H3 library that h3-js is built from. h3-js does not export it, so it is a constant in [functions/miscellaneous.js](functions/miscellaneous.js), and its example in [docs/api/miscellaneous.md](docs/api/miscellaneous.md) shows it. Change both when the version of h3-js in `package.json` changes, and the H3 version badge in the README. The tests compare all three with the `H3_VERSION` file of the h3-js package, and fail until they agree.
