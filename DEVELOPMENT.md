# Development

You need [Node.js](https://nodejs.org/) 22 or later.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets`: `Code.js`, which is h3-js and the core library in one bundle followed by a function for each formula, and the `appsscript.json` manifest. The tests load that built file into a JavaScript context without the globals of a browser or of Node, as Apps Script is.

Each run of the test workflow has the built script as an artifact, `h3-sheets`. Publishing a release attaches it to the release, as a zip file and as `Code.js` alone. The release's tag must be `v` followed by the version in `package.json`.

`npm run coverage` runs the tests with a coverage report, and writes the coverage data to `lcov.info`. The test workflow shows the report on the summary page of each run and uploads `lcov.info` as the `coverage` artifact. It also uploads to [Codecov](https://codecov.io/) if the repository has a `CODECOV_TOKEN` secret.

The functions are defined in [functions](functions), one file for each part of the H3 API. Each definition has the function's name, parameters and help text along with its implementation, so that the same table can drive both spreadsheets. [sheets](sheets) generates the Google Sheets script from it. [core](core) checks and converts arguments, applies a function to ranges, and reports errors.

`npm run format` formats the source with [Prettier](https://prettier.io/).

# Documentation

Each function has a section in the reference under [docs/api](docs/api), on the page for its part of the H3 API. The tests check that every function in the table has one, that its signature there matches its parameters, and that it has an example. They also run the examples.

An example is a code block marked `formula`. A line that starts with `=` is a formula, and the lines after it are the result it gives: a line for each row, with `|` between the cells of a row. A result that starts with `Error: ` is the message the formula fails with. A last line of `...` stands for more rows that are not shown.

````
```formula
=H3_LATLNG_TO_CELL(37.7759, -122.418, 9)
8928308280fffff
```
````

In an example, a range is written as an array, with commas between the cells of a row and semicolons between rows, such as `{37.7759; 0}` for a column of two cells.

# Updating h3-js

`H3_VERSION()` returns the version of the H3 library that h3-js is built from. h3-js does not export it, so it is a constant in [functions/miscellaneous.js](functions/miscellaneous.js), and its example in [docs/api/miscellaneous.md](docs/api/miscellaneous.md) shows it. Change both when the version of h3-js in `package.json` changes. The tests compare them with the `H3_VERSION` file of the h3-js package, and fail until they agree.
