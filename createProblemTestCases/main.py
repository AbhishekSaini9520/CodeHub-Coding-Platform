
import subprocess
import sys
from datetime import datetime
from pathlib import Path

from Generators.Array import COUNT, ALGORITHM, generate_array


ROOT = Path(__file__).resolve().parent

ALGORITHM_DIR = ROOT / "Algorithm"
BUILD_DIR = ROOT / "build"
RUNS_DIR = ROOT / "runs"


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
    main()
