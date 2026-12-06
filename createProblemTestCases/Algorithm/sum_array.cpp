#include <iostream>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int size;
    if (!(std::cin >> size)) {
        std::cerr << "Failed to read array size\n";
        return 1;
    }

    long long sum = 0;
    for (int i = 0; i < size; ++i) {
        long long value;
        if (!(std::cin >> value)) {
            std::cerr << "Failed to read array value\n";
            return 1;
        }
        sum += value;
    }

    std::cout << sum << '\n';
    return 0;
}
