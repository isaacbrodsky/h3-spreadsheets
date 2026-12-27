# Development

You need [Node.js](https://nodejs.org/) 22 or later.

```bash
npm ci
npm test
```

`npm run coverage` runs the tests with a coverage report, and writes the coverage data to `lcov.info`. The test workflow shows the report on the summary page of each run and uploads `lcov.info` as the `coverage` artifact. It also uploads to [Codecov](https://codecov.io/) if the repository has a `CODECOV_TOKEN` secret.

The functions are defined in [functions](functions), one file for each part of the H3 API. Each definition has the function's name, parameters and help text along with its implementation, so that the same table can drive both spreadsheets. [core](core) checks and converts arguments, applies a function to ranges, and reports errors.

`npm run format` formats the source with [Prettier](https://prettier.io/).
