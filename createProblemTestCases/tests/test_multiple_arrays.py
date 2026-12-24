import unittest

from main import generate_test_cases


REFERENCE_SOLUTION = """#include <iostream>
using namespace std;

int main() {
    int n, m;
    cin >> n >> m;
    long long firstSum = 0;
    long long secondSum = 0;
    for (int i = 0; i < n; ++i) {
        int value;
        cin >> value;
        firstSum += value;
    }
    for (int i = 0; i < m; ++i) {
        int value;
        cin >> value;
        secondSum += value;
    }
    cout << firstSum << " " << secondSum << "\\n";
}
"""

SINGLE_ARRAY_SOLUTION = """#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long total = 0;
    for (int i = 0; i < n; ++i) {
        int value;
        cin >> value;
        total += value;
    }
    cout << total << "\\n";
}
"""


class MultipleArrayGenerationTests(unittest.TestCase):
    def test_shared_length_arrays_use_header_then_array_lines(self):
        result = generate_test_cases({
            "generator": "Array",
            "config": {
                "mode": "multiple-random",
                "count": 1,
                "arrayCount": 2,
                "sameLength": True,
                "sharedLengthMin": 3,
                "sharedLengthMax": 3,
                "arrays": [
                    {"low": 1, "high": 1},
                    {"low": 2, "high": 2},
                ],
                "seed": 7,
            },
            "algorithmCode": REFERENCE_SOLUTION,
        })

        self.assertEqual(result["cases"][0]["input"], "3 3\n1 1 1\n2 2 2\n")
        self.assertEqual(result["cases"][0]["output"], "3 6\n")

    def test_different_lengths_use_each_array_range(self):
        result = generate_test_cases({
            "generator": "Array",
            "config": {
                "mode": "multiple-random",
                "count": 1,
                "arrayCount": 2,
                "sameLength": False,
                "arrays": [
                    {"minLength": 2, "maxLength": 2, "low": 1, "high": 1},
                    {"minLength": 3, "maxLength": 3, "low": 2, "high": 2},
                ],
                "seed": 7,
            },
            "algorithmCode": REFERENCE_SOLUTION,
        })

        self.assertEqual(result["cases"][0]["input"], "2 3\n1 1\n2 2 2\n")
        self.assertEqual(result["cases"][0]["output"], "2 6\n")

    def test_multiple_arrays_can_use_their_own_length_as_value_maximum(self):
        result = generate_test_cases({
            "generator": "Array",
            "config": {
                "mode": "multiple-random",
                "count": 1,
                "arrayCount": 2,
                "sameLength": False,
                "arrays": [
                    {
                        "minLength": 2,
                        "maxLength": 2,
                        "valueMaxMode": "array-length",
                    },
                    {
                        "minLength": 3,
                        "maxLength": 3,
                        "valueMaxMode": "array-length",
                    },
                ],
                "seed": 11,
            },
            "algorithmCode": REFERENCE_SOLUTION,
        })

        input_lines = result["cases"][0]["input"].splitlines()
        lengths = [int(value) for value in input_lines[0].split()]
        arrays = [
            [int(value) for value in line.split()]
            for line in input_lines[1:]
        ]
        self.assertEqual(lengths, [2, 3])
        for array, length in zip(arrays, lengths):
            self.assertEqual(len(array), length)
            self.assertTrue(all(1 <= value <= length for value in array))
        expected_sums = " ".join(str(sum(array)) for array in arrays)
        self.assertEqual(result["cases"][0]["output"].strip(), expected_sums)

    def test_single_random_array_can_use_its_length_as_value_maximum(self):
        result = generate_test_cases({
            "generator": "Array",
            "config": {
                "mode": "random",
                "count": 1,
                "n": 20,
                "valueMaxMode": "array-length",
                "seed": 11,
            },
            "algorithmCode": SINGLE_ARRAY_SOLUTION,
        })

        input_lines = result["cases"][0]["input"].splitlines()
        length = int(input_lines[0])
        values = [int(value) for value in input_lines[1].split()]
        self.assertEqual(len(values), length)
        self.assertTrue(all(1 <= value <= length for value in values))
        self.assertEqual(result["cases"][0]["output"].strip(), str(sum(values)))

    def test_rejects_invalid_per_array_length_range(self):
        with self.assertRaisesRegex(ValueError, "minLength must not exceed maxLength"):
            generate_test_cases({
                "generator": "Array",
                "config": {
                    "mode": "multiple-random",
                    "count": 1,
                    "arrayCount": 2,
                    "sameLength": False,
                    "arrays": [
                        {"minLength": 3, "maxLength": 2, "low": 1, "high": 1},
                        {"minLength": 1, "maxLength": 3, "low": 1, "high": 1},
                    ],
                },
                "algorithmCode": REFERENCE_SOLUTION,
            })


if __name__ == "__main__":
    unittest.main()
