"""Binary search for sorted integer sequences."""

from collections.abc import Sequence


def binary_search(values: Sequence[int], target: int) -> int:
    """Return a matching index, or -1 if target is absent."""
    low, high = 0, len(values)
    while low < high:
        mid = (low + high) // 2
        if values[mid] < target:
            low = mid + 1
        else:
            high = mid
    return low if low < len(values) and values[low] == target else -1
