# h3-spreadsheets

[h3-spreadsheets](https://github.com/isaacbrodsky/h3-spreadsheets) provides the [H3](https://github.com/uber/h3) geospatial indexing functions as spreadsheet formulas, for Google Sheets and Excel. It is built on [h3-js](https://github.com/uber/h3-js).

```
=H3_LATLNG_TO_CELL(37.7759, -122.418, 9)
```

You should see `8928308280fffff` as the result.

This project is in development. The package for Google Sheets is built, with a first few functions. The package for Excel is not built yet.

# Google Sheets

1. Download `Code.js` from the [latest release](https://github.com/isaacbrodsky/h3-spreadsheets/releases), or build it as described under [Development](#development).
2. In your spreadsheet, open Extensions > Apps Script.
3. Paste the contents of `Code.js` into a script file, replacing what is there, and save.
4. Back in the spreadsheet, enter a formula such as the one above.

The functions are then available in that spreadsheet, and in copies made of it. To update, paste the new `Code.js` over the old one.

# Functions

Names follow the [H3 API](https://h3geo.org/docs/api/indexing), in upper case with underscores and an `H3_` prefix.

| Function                                       | Returns                                                      |
| ---------------------------------------------- | ------------------------------------------------------------ |
| `H3_LATLNG_TO_CELL(lat, lng, res)`             | The cell containing a point                                  |
| `H3_CELL_TO_LAT(cell)`, `H3_CELL_TO_LNG(cell)` | The center of a cell                                         |
| `H3_GRID_DISK(origin, k)`                      | Each cell within `k` cells of the origin, in the cells below |

# Conventions

- Latitude and longitude are in degrees, both as arguments and as results.
- H3 indexes are hexadecimal text, such as `8928308280fffff`, both as arguments and as results. A spreadsheet number cannot hold a 64-bit index.
- A function returns a blank if any of its required arguments is a blank cell.
- A function that returns one value can be given ranges in place of single values. It then returns one result for each cell of the range, which is much faster than a formula in every row. Ranges given to one call must be the same size.
- A function that returns several values, such as `H3_GRID_DISK`, fills the cells below it.
- An error fails the formula, with a message that starts with the function's name, for example `H3_LATLNG_TO_CELL: Resolution argument was outside of acceptable range`. An error in a range also names the row.
- A result of more than 100,000 rows, or text longer than 32,767 characters, is an error.

# Development

You need [Node.js](https://nodejs.org/) 22 or later.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets`: `Code.js`, which is h3-js and the core library in one bundle followed by a function for each formula, and the `appsscript.json` manifest. The tests load that built file into a JavaScript context without the globals of a browser or of Node, as Apps Script is.

Each run of the test workflow has the built script as an artifact, `h3-sheets`. Publishing a release attaches it to the release, as a zip file and as `Code.js` alone. The release's tag must be `v` followed by the version in `package.json`.

The functions are defined in [functions](functions), one file for each part of the H3 API. Each definition has the function's name, parameters and help text along with its implementation, so that the same table can drive both spreadsheets. [sheets](sheets) generates the Google Sheets script from it. [core](core) checks and converts arguments, applies a function to ranges, and reports errors.

`npm run format` formats the source with [Prettier](https://prettier.io/).

# License

Copyright (c) 2026 Isaac Brodsky

The h3-js library is licensed under the [Apache 2.0 License](https://github.com/uber/h3-js/blob/master/LICENSE).

DGGRID Copyright (c) 2015 Southern Oregon University
