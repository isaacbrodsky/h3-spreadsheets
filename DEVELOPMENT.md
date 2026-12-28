# Development

You need [Node.js](https://nodejs.org/) 22.18 or later, which runs TypeScript files as they are.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets` and the Excel add-in to `dist/excel`.

# Types

The code is TypeScript. Node runs it as it is, and the build bundles it, so nothing is compiled to run the tests.

```bash
npm run typecheck
npm run type-coverage
```

- `npm run typecheck` checks the code twice. The second check, with `tsconfig.shipped.json`, is of the code that goes into the scripts, against the library of ES2019 alone. The build converts newer syntax for the hosts of the scripts, but it cannot convert a call to a newer method, such as `Array.prototype.at`, so this check fails on one.
- `npm run type-coverage` fails if anything in the checked code is of type `any`, or is a type assertion. The tests are checked as well as the code they test. Coverage is 100%.

A function is written with `define`, in [core/definition.ts](core/definition.ts). It gives the implementation its arguments as the parameters call for: text for an `index`, a number or `undefined` for an optional `res`, and so on. The result must be what the shape of the result calls for. The calls of h3-js are checked against the types that h3-js has.

The code has only syntax that can be removed to leave JavaScript, which is what Node requires: no enums, namespaces or parameter properties. Imports name the `.ts` file.

The Google Sheets script is `Code.js`, which is h3-js and the core library in one bundle followed by a function for each formula, and the `appsscript.json` manifest. The tests load that built file into a JavaScript context without the globals of a browser or of Node, as Apps Script is.

Each run of the test workflow has the built packages as artifacts, `h3-sheets` and `h3-excel`. Publishing a release attaches them to the release: the Google Sheets script as a zip file and as `Code.js` alone, and the Excel add-in as a zip file. The release's tag must be `v` followed by the version in `package.json`.

`npm run coverage` runs the tests with a coverage report, and writes the coverage data to `lcov.info`. The test workflow shows the report on the summary page of each run and uploads `lcov.info` as the `coverage` artifact. It also uploads to [Codecov](https://codecov.io/) if the repository has a `CODECOV_TOKEN` secret.

The functions are defined in [functions](functions), one file for each part of the H3 API. Each definition has the function's name, parameters and help text along with its implementation, so that the same table can drive both spreadsheets. [sheets](sheets) generates the Google Sheets script from it, and [excel](excel) generates the Excel add-in. [build](build) has what the two builds share. [core](core) checks and converts arguments, applies a function to ranges, and reports errors.

`npm run format` formats the source with [Prettier](https://prettier.io/).

# Excel add-in

`dist/excel` has the four files of the add-in:

- `manifest.xml` tells Excel where the other files are, and that the functions are in the namespace `H3`.
- `functions.js` is h3-js and the core library in one bundle, followed by the function that Excel calls for each formula.
- `functions.json` describes each function to Excel: its name, its parameters and its help text.
- `functions.html` is a page that loads `functions.js`, for where Excel runs functions in a web page.

Excel loads the last three from a web server over HTTPS, at the address in the manifest. The build writes that address into the manifest:

```bash
npm run build:excel -- --base-url https://example.com/h3/
```

Without `--base-url` the address is `https://localhost:3000/`, for a server on the same computer. In the workflows, the address comes from the repository variable `EXCEL_BASE_URL`, so set that variable to where releases are hosted for the attached add-in to be usable as it is.

To try the add-in, serve `dist/excel` at that address and [sideload](https://learn.microsoft.com/office/dev/add-ins/testing/test-debug-office-add-ins#sideload-an-office-add-in-for-testing) `manifest.xml`.

The tests load the built `functions.js` with a stand-in for the `CustomFunctions` object that Excel provides, and call the functions as the Excel documentation says Excel calls them. That is not a test in Excel. These are still to be checked there:

- That Excel accepts the manifest, which has functions alone and no task pane or ribbon button.
- That `H3` works as a namespace. `H3` is also the name of a cell, and Excel has to read `H3.LATLNG_TO_CELL(` as a function.
- How Excel gives the digits of `H3.CONSTRUCT_CELL`, which is a repeating parameter. The add-in takes them to be one array with a range for each argument, as Microsoft's documentation describes.
- What Excel gives for a blank cell in a range. The functions take a blank to be `""` or `null`. If Excel gives `0`, a blank latitude would be read as 0.
- That results fill the cells below and to the right, as they do in Google Sheets.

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

`H3_VERSION()` returns the version of the H3 library that h3-js is built from. h3-js does not export it, so it is a constant in [functions/miscellaneous.ts](functions/miscellaneous.ts), and its example in [docs/api/miscellaneous.md](docs/api/miscellaneous.md) shows it. Change both when the version of h3-js in `package.json` changes. The tests compare them with the `H3_VERSION` file of the h3-js package, and fail until they agree.
