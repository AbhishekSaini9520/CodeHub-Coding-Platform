
import json
import os
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

from Generators.Array import (
    ALGORITHM,
    COUNT,
    HIGH,
    LOW,
    generate_array,
)


ROOT = Path(__file__).resolve().parent

ALGORITHM_DIR = ROOT / "Algorithm"
BUILD_DIR = ROOT / "build"
RUNS_DIR = ROOT / "runs"
MAX_CASE_COUNT = 25
MAX_SIZE = 10_000
MAX_TOTAL_VALUES = 100_000
MAX_VALUE = 1_000_000_000
MAX_SOURCE_BYTES = 64_000
MAX_OUTPUT_CHARS = 65_536


def _validate_integer(value, name, minimum, maximum):
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{name} must be an integer")
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}")
    return value


def generate_test_cases(request):
    if not isinstance(request, dict):
        raise ValueError("Request must be a JSON object")
    if request.get("generator") != "Array":
        raise ValueError("Unsupported generator")

    config = request.get("config")
    if not isinstance(config, dict):
        raise ValueError("Generator config must be a JSON object")

    mode = config.get("mode")
    if not isinstance(mode, str) or mode not in {
        "random",
        "permutation-zero",
        "permutation-one",
        "single-outlier",
    }:
        raise ValueError("Invalid array generation mode")

    count = _validate_integer(config.get("count"), "count", 1, MAX_CASE_COUNT)
    max_size = _validate_integer(config.get("n"), "n", 1, MAX_SIZE)
    total_limit = 2 if mode == "single-outlier" else 1
    if count * max_size * total_limit > MAX_TOTAL_VALUES:
        raise ValueError(f"count multiplied by n must not exceed {MAX_TOTAL_VALUES // total_limit}")

    if mode == "random":
        low = _validate_integer(config.get("low", LOW), "low", -MAX_VALUE, MAX_VALUE)
        high = _validate_integer(config.get("high", HIGH), "high", -MAX_VALUE, MAX_VALUE)
        if low > high:
            raise ValueError("low must not exceed high")
    else:
        low, high = LOW, HIGH

    seed = config.get("seed")
    if seed is not None:
        seed = _validate_integer(seed, "seed", -2**63, 2**63 - 1)

    algorithm_code = request.get("algorithmCode")
    if not isinstance(algorithm_code, str) or not algorithm_code.strip():
        raise ValueError("A C++ reference solution is required")
    if len(algorithm_code.encode("utf-8")) > MAX_SOURCE_BYTES:
        raise ValueError(f"C++ reference solution must not exceed {MAX_SOURCE_BYTES} bytes")

    cases = []
    for case_index in range(count):
        values = generate_array(
            case_index,
            mode=mode,
            max_size=max_size,
            low=low,
            high=high,
            seed=seed,
        )
        input_data = f"{len(values)}\n{' '.join(map(str, values))}\n"
        cases.append({"input": input_data, "output": ""})

    compiler = shutil.which("g++")
    if compiler is None:
        raise RuntimeError("g++ was not found on the backend PATH")

    ALGORITHM_DIR.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="admin-generator-", dir=ALGORITHM_DIR) as temp_dir:
        work_dir = Path(temp_dir)
        source = work_dir / "solution.cpp"
        executable = work_dir / ("solution.exe" if os.name == "nt" else "solution")
        source.write_text(algorithm_code, encoding="utf-8")

        try:
            compile_result = subprocess.run(
                [compiler, "-std=c++17", "-O2", str(source), "-o", str(executable)],
                cwd=work_dir,
                capture_output=True,
                text=True,
                timeout=30,
                check=False,
            )
        except subprocess.TimeoutExpired as error:
            raise RuntimeError("C++ compilation timed out after 30 seconds") from error

        if compile_result.returncode != 0:
            compiler_output = (compile_result.stderr or compile_result.stdout or "").strip()
            raise RuntimeError(f"C++ compilation failed:\n{compiler_output[:4000]}")

        for case in cases:
            try:
                run_result = subprocess.run(
                    [str(executable)],
                    input=case["input"],
                    cwd=work_dir,
                    capture_output=True,
                    text=True,
                    timeout=2,
                    check=False,
                )
            except subprocess.TimeoutExpired as error:
                raise RuntimeError("C++ solution exceeded the 2 second limit for a test case") from error

            if run_result.returncode != 0:
                runtime_output = (run_result.stderr or run_result.stdout or "").strip()
                raise RuntimeError(f"C++ solution exited with code {run_result.returncode}:\n{runtime_output[:4000]}")
            if len(run_result.stdout) > MAX_OUTPUT_CHARS:
                raise RuntimeError(f"C++ solution output exceeded {MAX_OUTPUT_CHARS} characters")
            case["output"] = run_result.stdout

    return {"cases": cases}


def main():

    # Create folders
    run_dir = RUNS_DIR / datetime.now().strftime("run-%Y%m%d-%H%M%S-%f")

    input_dir = run_dir / "inputs"
    output_dir = run_dir / "outputs"

    input_dir.mkdir(parents=True)
    output_dir.mkdir()
    BUILD_DIR.mkdir(exist_ok=True)

    # Generate inputs
    for i in range(COUNT):

        arr = generate_array(i)

        data = f"{len(arr)}\n{' '.join(map(str, arr))}\n"

        (input_dir / f"{i+1}.in").write_text(data)

    print("Inputs generated!")

    # Compile C++ code
    filename = ALGORITHM if ALGORITHM.endswith(".cpp") else ALGORITHM + ".cpp"
    source = ALGORITHM_DIR / filename

    if not source.is_file():
        raise FileNotFoundError(f"Algorithm not found: {source}")

    executable = BUILD_DIR / source.stem

    if sys.platform == "win32":
        executable = executable.with_suffix(".exe")

    subprocess.run(
        ["g++", "-std=c++17", "-O2", str(source), "-o", str(executable)],
        check=True
    )

    print("Compilation successful!")

    # Execute test cases
    for i in range(COUNT):

        input_file = input_dir / f"{i+1}.in"
        output_file = output_dir / f"{i+1}.out"

        result = subprocess.run(
            [str(executable)],
            input=input_file.read_text(),
            capture_output=True,
            text=True,
            check=True
        )

        output_file.write_text(result.stdout)

    print("All test cases completed!")
    print("Inputs:", input_dir)
    print("Outputs:", output_dir)


if __name__ == "__main__":
    if len(sys.argv) == 2 and sys.argv[1] == "--json":
        try:
            result = generate_test_cases(json.load(sys.stdin))
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
            print(json.dumps({"error": str(error)}))
            sys.exit(1)
        print(json.dumps(result))
    else:
        main()
