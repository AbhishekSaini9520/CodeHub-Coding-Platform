
import random

# ========== CONFIGURATION ==========

MODE = "random"
N = 100
COUNT = 5

LOW = 1
HIGH = 1000

ALGORITHM = "sum_array.cpp"

SEED = None


# ========== ARRAY GENERATOR ==========

def generate_array(
    case_index=0,
    mode=MODE,
    max_size=N,
    low=LOW,
    high=HIGH,
    seed=SEED,
    value_max_is_array_length=False,
):

    case_seed = None if seed is None else seed + case_index
    rng = random.Random(case_seed)

    n = rng.randint(1, max_size)

    if mode == "random":
        if value_max_is_array_length:
            return [rng.randint(1, n) for _ in range(n)]
        if low > high:
            raise ValueError("LOW must not exceed HIGH")

        return [rng.randint(low, high) for _ in range(n)]

    elif mode == "permutation-zero":
        arr = list(range(n))
        rng.shuffle(arr)
        return arr

    elif mode == "permutation-one":
        arr = list(range(1, n + 1))
        rng.shuffle(arr)
        return arr

    elif mode == "single-outlier":
        single = rng.randint(1, n)
        arr = []

        for i in range(1, n + 1):
            if i == single:
                arr.append(i)
            else:
                arr.extend([i, i])

        rng.shuffle(arr)
        return arr

    else:
        raise ValueError(f"Invalid MODE: {mode}")


def generate_multiple_arrays(
    case_index,
    arrays,
    same_length,
    shared_length_min,
    shared_length_max,
    seed=SEED,
):
    case_seed = None if seed is None else seed + case_index
    rng = random.Random(case_seed)

    if same_length:
        lengths = [rng.randint(shared_length_min, shared_length_max)] * len(arrays)
    else:
        lengths = [
            rng.randint(array["minLength"], array["maxLength"])
            for array in arrays
        ]

    generated_arrays = []
    for array, length in zip(arrays, lengths):
        if array["valueMaxMode"] == "array-length":
            values = [rng.randint(1, length) for _ in range(length)]
        else:
            values = [rng.randint(array["low"], array["high"]) for _ in range(length)]
        generated_arrays.append(values)

    return generated_arrays


if N < 1 or COUNT < 1:
    raise ValueError("N and COUNT must be at least 1")
