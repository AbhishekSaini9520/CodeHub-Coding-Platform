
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

def generate_array(case_index=0):

    seed = None if SEED is None else SEED + case_index
    rng = random.Random(seed)

    # Random size between 1 and N for every test case
    n = rng.randint(1, N)

    if MODE == "random":
        if LOW > HIGH:
            raise ValueError("LOW must not exceed HIGH")

        return [rng.randint(LOW, HIGH) for _ in range(n)]

    elif MODE == "permutation-zero":
        arr = list(range(n))
        rng.shuffle(arr)
        return arr

    elif MODE == "permutation-one":
        arr = list(range(1, n + 1))
        rng.shuffle(arr)
        return arr

    elif MODE == "single-outlier":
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
        raise ValueError("Invalid MODE")


if N < 1 or COUNT < 1:
    raise ValueError("N and COUNT must be at least 1")
