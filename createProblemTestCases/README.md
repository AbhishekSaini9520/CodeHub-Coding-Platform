# Array Test-Case Generator and C++ Runner

This project generates array inputs with Python, compiles a selected C++ algorithm, and
runs that algorithm once for each generated input.

## Run the pipeline

From the project directory, run:

```powershell
python main.py
```

The pipeline:

1. Creates a uniquely named folder under `runs/`.
2. Generates `COUNT` inputs and saves them under that run's `inputs/` directory.
3. Compiles the selected C++ source from `Algorithm/` using `g++ -std=c++17 -O2`.
4. Runs the compiled program on each input and saves its standard output under `outputs/`.

For example:

```text
runs/
  run-20261206-182015-305101/
    inputs/
      1.in
      2.in
    outputs/
      1.out
      2.out
build/
  sum_array.exe
```

The executable has an `.exe` extension on Windows.

## Configure the generator and algorithm

Edit the configuration constants near the top of `Generators/Array.py`:

```python
MODE = "random"
N = 100
COUNT = 5
LOW = 1
HIGH = 1000
ALGORITHM = "sum_array.cpp"
SEED = None
```

- `MODE` selects the array pattern: `random`, `permutation-zero`, `permutation-one`,
  or `single-outlier`.
- `N` is the maximum size. Each test case independently chooses a size uniformly from
  `1` through `N`, inclusive.
- `COUNT` is the number of input cases to generate.
- `LOW` and `HIGH` set the inclusive value bounds for `random` mode.
- `ALGORITHM` names a `.cpp` source file in `Algorithm/`. The `.cpp` suffix is optional.
- Set `SEED` to an integer for repeatable test cases. Each case uses `SEED + case_index`.
  Leave it as `None` for a non-fixed seed.

For `single-outlier`, the selected size is the number of distinct values. The generated
array contains `2*n-1` values: one value occurs once and every other value occurs twice.

## Input and algorithm format

Every generated input contains two lines: the actual array length, followed by its
space-separated values. For example:

```text
4
3 1 4 2
```

A C++ algorithm should read this format from standard input and write its answer to
standard output. `Algorithm/sum_array.cpp` is the included example. Add another `.cpp`
file under `Algorithm/` and set `ALGORITHM` to its filename to run it instead.

The project requires Python and a C++17 compiler available as `g++` on `PATH`.

## Generate cases from the admin problem form

The admin-only `POST /problem/generate-test-cases` endpoint invokes `python main.py
--json` with an `Array` generator config and the admin-entered C++ reference
solution. It returns generated input/output pairs without writing persistent
sources or run files. The temporary C++ source and executable are created under
`Algorithm/` and removed when generation finishes. The backend uses `python` on
Windows and `python3` elsewhere by default; set `PYTHON_EXECUTABLE` if needed.

The JSON request has this shape:

```json
{
  "generator": "Array",
  "config": {
    "mode": "random",
    "count": 5,
    "n": 100,
    "low": 1,
    "high": 1000,
    "seed": null
  },
  "algorithmCode": "#include <iostream> ..."
}
```

For multiple random arrays, use `mode: "multiple-random"`. With `sameLength: true`,
the generator chooses one length from the shared range and uses it for each array.
With `sameLength: false`, each array's length is chosen independently from its own
range. Each array can use fixed `low`/`high` value bounds or set
`valueMaxMode: "array-length"` to generate values from 1 through that array's
actual generated length (`n`, `m`, etc.). Single-array `random` mode supports the
same option. The generated input has all lengths on the first line, followed by
one array per line. For example:

```json
{
  "generator": "Array",
  "config": {
    "mode": "multiple-random",
    "count": 5,
    "arrayCount": 2,
    "sameLength": false,
    "arrays": [
      { "minLength": 2, "maxLength": 5, "valueMaxMode": "array-length" },
      { "minLength": 3, "maxLength": 6, "low": 20, "high": 50 }
    ],
    "seed": null
  },
  "algorithmCode": "#include <iostream> ..."
}
```

For two generated arrays, an input can look like:

```text
4 3
2 8 1 5
22 49 30
```

Run the generator tests from this directory with:

```shell
python -m unittest discover -s tests
```

The admin endpoint applies limits to testcase count, array size, total generated
values, source size, compilation time, runtime per test case, and output size.
Generated cases should be treated as hidden test cases. The submitted C++ code is
compiled and run locally by the backend, so this endpoint must remain admin-only.

## Project layout

```text
main.py                  Pipeline entry point
Generators/Array.py      Generator configuration and array-generation functions
Algorithm/               C++ algorithms; currently contains sum_array.cpp
tests/                   Test-case generation tests
build/                   Compiled algorithm executables (generated)
runs/                    Generated inputs and algorithm outputs (generated)
README.md                Project instructions
.gitignore               Excludes generated files and Python caches
```
