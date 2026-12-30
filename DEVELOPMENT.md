# Development

You need [Node.js](https://nodejs.org/) 22.18 or later.

```bash
npm ci
npm test
npm run build
```

`npm run build` writes the Google Sheets script to `dist/sheets` and the Excel add-in to `dist/excel`.

# Checks

```bash
npm run typecheck
npm run type-coverage
npm run coverage
npm run format
```

- `npm run typecheck` runs two checks: all the code, then only the code that goes into the scripts (with `tsconfig.shipped.json`), against the ES2019 library alone. The second check catches a call to a method newer than ES2019, such as `Array.prototype.at`, which the build cannot convert.
- `npm run type-coverage` fails if anything in the checked code has type `any` or is a type assertion.
- `npm run coverage` runs the tests, prints a coverage report of the TypeScript, fails if coverage is below 100% and writes `lcov.info`.
- `npm run format` formats the code with [Prettier](https://prettier.io/).

The test workflow runs these checks. It adds the coverage report to the summary of each run, uploads `lcov.info` as the `coverage` artifact and sends it to [Codecov](https://codecov.io/), which needs the repository's `CODECOV_TOKEN` secret.

# Code

| Directory                  | Contents                                                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [functions](functions)     | The function definitions (name, parameters, help text and implementation), one file for each section of the H3 API, and the geometry code they share. The Google Sheets and Excel packages are generated from them. |
| [core](core)               | Checks and converts arguments, applies a function to ranges, and reports errors.                                                                                                                                    |
| [sheets](sheets)           | Generates the Google Sheets script from the definitions.                                                                                                                                                            |
| [excel](excel)             | Generates the Excel add-in from the definitions.                                                                                                                                                                    |
| [libreoffice](libreoffice) | Implements the functions in Python for the LibreOffice extension, and generates their names and help text from the definitions.                                                                                     |
| [build](build)             | Code shared by the builds.                                                                                                                                                                                          |
| [site](site)               | Builds the website.                                                                                                                                                                                                 |
| [docs/api](docs/api)       | The function reference.                                                                                                                                                                                             |
| [test](test)               | The tests.                                                                                                                                                                                                          |

Define a function with `define`, from [core/definition.ts](core/definition.ts). It types the implementation's arguments from the parameters (text for a `cell`, a number or `undefined` for an optional `res`, and so on) and its result from the shape of the result.

The code has only syntax that can be removed to leave plain JavaScript (same as Node's requirements for typed code): no enums, namespaces or parameter properties. Imports include the `.ts` extension.

# Google Sheets script

`dist/sheets` has two files:

- `Code.js` is h3-js and the core library in one bundle, followed by a function for each formula.
- `appsscript.json` is the Apps Script manifest.

The tests load the built `Code.js` into a JavaScript context with no browser or Node globals, like Apps Script.

# Excel add-in

The add-in is four files in `dist/excel`:

- `manifest.xml` tells Excel where the other files are and sets the `H3GEO` namespace.
- `functions.js` is h3-js and the core library in one bundle, followed by the function that Excel calls for each formula.
- `functions.json` describes each function to Excel: its name, parameters and help text.
- `functions.html` loads `functions.js` where Excel runs custom functions in a web page.

It also loads Microsoft's custom functions runtime, `custom-functions-runtime.js`, from Microsoft's CDN. Do not copy that file into the repository.

Excel loads the last three over HTTPS from the address in the manifest. Set that address when you build:

```bash
npm run build:excel -- --base-url https://example.com/h3/
```

The default is `https://localhost:3000/`. You can also set the address with the `H3_EXCEL_BASE_URL` environment variable.

In the release workflow, the default is the GitHub Pages site. Note: the release add-in always runs the latest version. To host the add-in elsewhere, set the repository variable `EXCEL_BASE_URL`.

To try the add-in, serve `dist/excel` at that address and [sideload](https://learn.microsoft.com/office/dev/add-ins/testing/test-debug-office-add-ins#sideload-an-office-add-in-for-testing) `manifest.xml`.

The tests load the built `functions.js` with a stand-in for the `CustomFunctions` object that Excel provides, and call the functions the way Excel's documentation describes. They do not run Excel.

# LibreOffice extension

The functions are implemented in Python with [h3-py](https://github.com/uber/h3-py). Their names, parameters and help text are generated from the function table.

To build it you need Linux with the LibreOffice SDK (`libreoffice-dev` on Debian and Ubuntu), [uv](https://docs.astral.sh/uv/) and `zip`:

```bash
npm run build:libreoffice
```

This writes `dist/libreoffice/h3.oxt`. Install it with Tools > Extensions in LibreOffice, then restart LibreOffice.

h3-py is a compiled library, and each build of it works with one version of Python on one platform. `h3.oxt` contains the builds for these, and loads the one that matches the Python that LibreOffice runs:

- Python 3.10 to 3.15
- Linux and Windows on x86-64 and ARM, and macOS on Apple silicon

There is no h3-py build for macOS on Intel, or for Python 3.10 on Windows on ARM.

To build for a specific target:

```bash
npm run build:libreoffice -- --target cp312-linux-x86_64
```

That extension only installs in a LibreOffice that runs Python 3.12 on x86-64 Linux. Elsewhere, installing it fails with a message that names the target LibreOffice needs. Repeat `--target` to include several.

The files in the extension are:

- `h3.rdb`, compiled from `h3.idl`, declares a method for each function.
- `CalcAddIns.xcu` defines the names and help text that Calc shows.
- `description.xml` sets the name and version of the extension. LibreOffice shows the text in `description.txt`.
- `functions.json` describes the parameters to the Python code.
- `addin.py` is the component that Calc loads.
- `pythonpath` contains the function implementations and the code that checks and converts arguments.
- `lib` contains the h3-py builds, in a directory for each target.

When Calc saves a spreadsheet, it replaces the name of each function with a longer one from `h3.idl`. For example, `H3_GRID_DISK` is saved as `COM.ISAACBRODSKY.H3SPREADSHEETS.FUNCTIONS.GRIDDISK`. When it opens the file, it looks for a function with that longer name.

The longer name is made of the module and service names in [libreoffice/generate.ts](libreoffice/generate.ts) and the function's name in the function table. If any of these change, the formulas in spreadsheets that are already saved stop working.

When you add a function to the function table, add its implementation to [functions.py](libreoffice/python/pythonpath/h3_spreadsheets/functions.py). When you change what a function returns in TypeScript, make the same change in Python.

The Python tests check that the Python functions return the same results as the TypeScript functions. To run them, first build the extension. Then run the Node tests to record their calls and results, and run the Python tests with the Python that LibreOffice uses:

```bash
rm -rf dist/libreoffice/calls && mkdir dist/libreoffice/calls
H3_RECORD_CALLS="$PWD/dist/libreoffice/calls" npm test
python3 -m unittest discover libreoffice/test
```

- `test_runtime.py` tests the behavior that is specific to Calc.
- `test_conformance.py` runs the recorded calls in Python, and compares the results with the recorded results.
- `test_polygon.py` tests reading polygons, with the same cases as `test/regions.test.ts`.
- `test_target.py` tests how the extension chooses its h3-py build.
- `test_types.py` tests that the type annotations of the Python functions match the function table, and that the names of the parameters in the stubs match h3-py.
- `test_calc.py` installs the extension in LibreOffice and runs the examples in `docs/api` in Calc.

To check the Python code:

```bash
uv run --project libreoffice ty check --project libreoffice
uv run --project libreoffice ruff check libreoffice
uv run --project libreoffice ruff format --check libreoffice
```

[ty](https://docs.astral.sh/ty/) checks the types with all its rules, except one that needs Python 3.12. [Ruff](https://docs.astral.sh/ruff/) checks that every function has type annotations, without `Any`, and checks for likely bugs, unused code, outdated syntax, import order and formatting. The types of h3-py and of LibreOffice's Python modules are in `libreoffice/stubs`, which contains only the parts that the extension uses.

To measure the coverage of the Python code, with the calls recorded:

```bash
export PYTHONPATH=libreoffice/test COVERAGE_RCFILE=libreoffice/pyproject.toml
uv run --project libreoffice coverage run -m unittest test_conformance test_polygon test_runtime test_target
uv run --project libreoffice coverage combine
uv run --project libreoffice coverage report
```

The report fails if coverage is below 100%. It does not include `addin.py`, which runs inside LibreOffice and is tested by `test_calc.py`. The `libreoffice` workflow runs this and sends the coverage to Codecov.

To update h3-py, change its version in [pyproject.toml](libreoffice/pyproject.toml) and run `uv lock --project libreoffice`. h3-py and h3-js must use the same version of H3. `test_runtime.py` checks this.

# Releases

To release, publish a GitHub release whose tag is `v` followed by the version in `package.json`, such as `v0.1.0`. The release workflow builds the packages and attaches them to the release:

- the Google Sheets script, as a zip file and as `Code.js` alone
- the Excel add-in, as a zip file
- the LibreOffice extension, as an `.oxt` file

The test workflow also uploads the built packages on each run, as the artifacts `h3-sheets`, `h3-excel` and `h3-libreoffice`.

The LibreOffice extension is tested on Linux, Windows and macOS before a release.

If the repository is public, the release workflow also attests where the files were built. Check a file with `gh attestation verify`.

# Website

`npm run build:site` writes the website to `dist/site`:

- The home page is the README, with links to download the packages.
- Each file in `docs/api` becomes a page of the function reference.
- `sheets/` has the built Google Sheets script and `excel/` has the built Excel add-in (written by `npm run build`).

Pass the site's address, which goes into the add-in's manifest:

```bash
npm run build:site -- --base-url https://example.com/h3/
```

The `pages` workflow builds the site and publishes it with [GitHub Pages](https://docs.github.com/pages) when a version tag such as `v1.2.3` is pushed, or when it is run manually. The address comes from GitHub Pages.

The code that builds the site is in [site](site). It renders the Markdown with [marked](https://marked.js.org/). A link to a file that is a page becomes a link to that page, and a link to any other file in the repository goes to the file on GitHub.

# Updating h3-js

When you change the version of h3-js in `package.json`, update the H3 version in three places:

- the constant in [functions/miscellaneous.ts](functions/miscellaneous.ts) that `H3_VERSION()` returns
- the `H3_VERSION` example in [docs/api/miscellaneous.md](docs/api/miscellaneous.md)
- the H3 version badge in the README

Then update h3-py to a release that uses the same version of H3, as described in [LibreOffice extension](#libreoffice-extension).

The version is a constant here because h3-js does not export it. Note: the three above are checked in tests.
