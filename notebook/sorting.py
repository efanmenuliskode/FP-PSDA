"""Efficient sorting algorithm implementations from scratch.

Algorithms implemented:
- Timsort: O(n log n) worst-case, O(n) best-case, stable, adaptive hybrid
  (Binary Insertion Sort + Merge Sort on natural runs). Default general-purpose sort.
- Radix Sort (LSD): O(d * (n + b)) linear-time, stable sort for non-negative integers.
  Optimal for integer columns such as release_year, duration_value, and show_id_num.
- Merge Sort: O(n log n) guaranteed worst-case, stable divide-and-conquer sort.
- 3-Way Quick Sort (Median-of-Three): O(n log n) average, O(n) when keys have many
  duplicates (e.g., release_year, rating, type), in-place partitioning.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable, Sequence
import time


@dataclass(frozen=True)
class SortAlgorithmMeta:
    name: str
    display_name: str
    best_case: str
    average_case: str
    worst_case: str
    space_complexity: str
    stable: bool
    description: str


SORT_ALGORITHMS: dict[str, SortAlgorithmMeta] = {
    "timsort": SortAlgorithmMeta(
        name="timsort",
        display_name="Timsort (Hybrid Adaptive)",
        best_case="O(n)",
        average_case="O(n log n)",
        worst_case="O(n log n)",
        space_complexity="O(n)",
        stable=True,
        description=(
            "Algoritma hybrid adaptif (Binary Insertion Sort + Merge Sort pada natural runs). "
            "Sangat efisien pada data nyata yang sebagian terurut dan menjaga stabilitas urutan."
        ),
    ),
    "radix_sort": SortAlgorithmMeta(
        name="radix_sort",
        display_name="LSD Radix Sort (Integer Linear)",
        best_case="O(d·(n + k))",
        average_case="O(d·(n + k))",
        worst_case="O(d·(n + k))",
        space_complexity="O(n + k)",
        stable=True,
        description=(
            "Sorting non-perbandingan berwaktu linear untuk kolom bilangan bulat non-negatif "
            "(seperti release_year, duration_value, show_id_num) dengan basis 256."
        ),
    ),
    "quicksort_3way": SortAlgorithmMeta(
        name="quicksort_3way",
        display_name="3-Way Quick Sort (Median-of-3)",
        best_case="O(n)",
        average_case="O(n log n)",
        worst_case="O(n log n)*",
        space_complexity="O(log n)",
        stable=False,
        description=(
            "Quick Sort dengan partisi 3 arah (Dutch National Flag) dan pivot median-of-three. "
            "Sangat cepat untuk kolom dengan banyak nilai duplikat seperti rating, type, dan release_year."
        ),
    ),
    "merge_sort": SortAlgorithmMeta(
        name="merge_sort",
        display_name="Merge Sort (Divide & Conquer)",
        best_case="O(n log n)",
        average_case="O(n log n)",
        worst_case="O(n log n)",
        space_complexity="O(n)",
        stable=True,
        description=(
            "Algoritma divide-and-conquer dengan jaminan worst-case O(n log n) dan sifat stabil."
        ),
    ),
}


def _make_key_extractor(column: str, numeric: bool = False) -> Callable[[dict[str, Any]], Any]:
    """Build a normalized sort key extractor for a record dictionary."""
    if numeric:
        return lambda row: row[column]
    return lambda row: str(row[column]).casefold()


def _compute_min_run(n: int) -> int:
    """Compute optimal minimum run length for Timsort (32..64)."""
    r = 0
    while n >= 64:
        r |= n & 1
        n >>= 1
    return n + r


def _binary_insertion_sort(
    pairs: list[tuple[Any, dict[str, Any]]],
    left: int,
    right: int,
    start: int,
) -> None:
    """Sort pairs[left:right] assuming pairs[left:start] is already sorted."""
    for i in range(start, right):
        item = pairs[i]
        key = item[0]
        lo = left
        hi = i
        while lo < hi:
            mid = (lo + hi) >> 1
            if key < pairs[mid][0]:
                hi = mid
            else:
                lo = mid + 1
        # Shift elements right to insert item at lo (maintains stability)
        pairs[lo + 1 : i + 1] = pairs[lo:i]
        pairs[lo] = item


def _merge_runs(
    pairs: list[tuple[Any, dict[str, Any]]],
    start1: int,
    len1: int,
    start2: int,
    len2: int,
) -> None:
    """Stable merge of two adjacent sorted runs in pairs."""
    left_run = pairs[start1 : start1 + len1]
    i = 0
    j = start2
    end2 = start2 + len2
    k = start1

    while i < len1 and j < end2:
        # <= preserves stability (left run element comes first on tie)
        if left_run[i][0] <= pairs[j][0]:
            pairs[k] = left_run[i]
            i += 1
        else:
            pairs[k] = pairs[j]
            j += 1
        k += 1

    if i < len1:
        pairs[k : k + (len1 - i)] = left_run[i:len1]


def timsort(
    records: Sequence[dict[str, Any]],
    key_fn: Callable[[dict[str, Any]], Any],
    ascending: bool = True,
) -> list[dict[str, Any]]:
    """Timsort implemented from scratch using natural runs + binary insertion + merge stack."""
    n = len(records)
    if n <= 1:
        return list(records)

    # Decorate-Sort-Undecorate to compute keys once: O(n) key evaluations
    pairs: list[tuple[Any, dict[str, Any]]] = [(key_fn(row), row) for row in records]
    min_run = _compute_min_run(n)
    run_stack: list[tuple[int, int]] = []  # (start_index, length)

    i = 0
    while i < n:
        run_start = i
        if i + 1 < n:
            if pairs[i + 1][0] < pairs[i][0]:
                # Strictly descending natural run -> reverse to preserve stability
                i += 2
                while i < n and pairs[i][0] < pairs[i - 1][0]:
                    i += 1
                pairs[run_start:i] = pairs[run_start:i][::-1]
            else:
                # Non-decreasing natural run
                i += 2
                while i < n and pairs[i][0] >= pairs[i - 1][0]:
                    i += 1
        else:
            i += 1

        run_len = i - run_start
        if run_len < min_run:
            force_end = min(run_start + min_run, n)
            _binary_insertion_sort(pairs, run_start, force_end, run_start + run_len)
            i = force_end
            run_len = force_end - run_start

        run_stack.append((run_start, run_len))

        # Maintain Timsort merge invariants on stack
        while len(run_stack) > 1:
            stack_len = len(run_stack)
            if stack_len >= 3 and run_stack[-3][1] <= run_stack[-2][1] + run_stack[-1][1]:
                if run_stack[-3][1] < run_stack[-1][1]:
                    s1, l1 = run_stack[-3]
                    s2, l2 = run_stack[-2]
                    _merge_runs(pairs, s1, l1, s2, l2)
                    run_stack[-3] = (s1, l1 + l2)
                    run_stack.pop(-2)
                else:
                    s1, l1 = run_stack[-2]
                    s2, l2 = run_stack[-1]
                    _merge_runs(pairs, s1, l1, s2, l2)
                    run_stack[-2] = (s1, l1 + l2)
                    run_stack.pop()
            elif run_stack[-2][1] <= run_stack[-1][1]:
                s1, l1 = run_stack[-2]
                s2, l2 = run_stack[-1]
                _merge_runs(pairs, s1, l1, s2, l2)
                run_stack[-2] = (s1, l1 + l2)
                run_stack.pop()
            else:
                break

    # Collapse remaining runs
    while len(run_stack) > 1:
        s1, l1 = run_stack[-2]
        s2, l2 = run_stack[-1]
        _merge_runs(pairs, s1, l1, s2, l2)
        run_stack[-2] = (s1, l1 + l2)
        run_stack.pop()

    if not ascending:
        # Reverse while preserving stability for equal keys
        result: list[dict[str, Any]] = []
        idx = n - 1
        while idx >= 0:
            end_group = idx
            k = pairs[idx][0]
            while idx > 0 and pairs[idx - 1][0] == k:
                idx -= 1
            for g in range(idx, end_group + 1):
                result.append(pairs[g][1])
            idx -= 1
        return result

    return [row for _, row in pairs]


def merge_sort(
    records: Sequence[dict[str, Any]],
    key_fn: Callable[[dict[str, Any]], Any],
    ascending: bool = True,
) -> list[dict[str, Any]]:
    """Bottom-up iterative Merge Sort with O(n log n) guaranteed worst-case & stability."""
    n = len(records)
    if n <= 1:
        return list(records)

    src: list[tuple[Any, dict[str, Any]]] = [(key_fn(row), row) for row in records]
    dst: list[tuple[Any, dict[str, Any]]] = [None] * n  # type: ignore[list-item]

    width = 1
    while width < n:
        for left in range(0, n, 2 * width):
            mid = min(left + width, n)
            right = min(left + 2 * width, n)
            i = left
            j = mid
            k = left
            while i < mid and j < right:
                if ascending:
                    take_left = src[i][0] <= src[j][0]
                else:
                    take_left = src[i][0] >= src[j][0]
                if take_left:
                    dst[k] = src[i]
                    i += 1
                else:
                    dst[k] = src[j]
                    j += 1
                k += 1
            while i < mid:
                dst[k] = src[i]
                i += 1
                k += 1
            while j < right:
                dst[k] = src[j]
                j += 1
                k += 1
        src, dst = dst, src
        width *= 2

    return [row for _, row in src]


def quicksort_3way(
    records: Sequence[dict[str, Any]],
    key_fn: Callable[[dict[str, Any]], Any],
    ascending: bool = True,
) -> list[dict[str, Any]]:
    """Iterative 3-Way Quick Sort (Dutch National Flag) with Median-of-Three pivot."""
    n = len(records)
    if n <= 1:
        return list(records)

    pairs: list[tuple[Any, dict[str, Any]]] = [(key_fn(row), row) for row in records]
    stack: list[tuple[int, int]] = [(0, n - 1)]

    while stack:
        lo, hi = stack.pop()
        # Use insertion sort cutoff for tiny subarrays
        if hi - lo <= 16:
            for i in range(lo + 1, hi + 1):
                item = pairs[i]
                k = item[0]
                j = i - 1
                if ascending:
                    while j >= lo and pairs[j][0] > k:
                        pairs[j + 1] = pairs[j]
                        j -= 1
                else:
                    while j >= lo and pairs[j][0] < k:
                        pairs[j + 1] = pairs[j]
                        j -= 1
                pairs[j + 1] = item
            continue

        # Median-of-three pivot selection to avoid worst-case on sorted input
        mid = (lo + hi) >> 1
        a, b, c = pairs[lo][0], pairs[mid][0], pairs[hi][0]
        if (a <= b <= c) or (c <= b <= a):
            pivot_idx = mid
        elif (b <= a <= c) or (c <= a <= b):
            pivot_idx = lo
        else:
            pivot_idx = hi

        pairs[lo], pairs[pivot_idx] = pairs[pivot_idx], pairs[lo]
        pivot = pairs[lo][0]

        lt = lo
        gt = hi
        i = lo + 1

        if ascending:
            while i <= gt:
                val = pairs[i][0]
                if val < pivot:
                    pairs[lt], pairs[i] = pairs[i], pairs[lt]
                    lt += 1
                    i += 1
                elif val > pivot:
                    pairs[i], pairs[gt] = pairs[gt], pairs[i]
                    gt -= 1
                else:
                    i += 1
        else:
            while i <= gt:
                val = pairs[i][0]
                if val > pivot:
                    pairs[lt], pairs[i] = pairs[i], pairs[lt]
                    lt += 1
                    i += 1
                elif val < pivot:
                    pairs[i], pairs[gt] = pairs[gt], pairs[i]
                    gt -= 1
                else:
                    i += 1

        # Push larger partition first to bound stack space to O(log n)
        left_size = lt - lo
        right_size = hi - gt
        if left_size > right_size:
            if lo < lt - 1:
                stack.append((lo, lt - 1))
            if gt + 1 < hi:
                stack.append((gt + 1, hi))
        else:
            if gt + 1 < hi:
                stack.append((gt + 1, hi))
            if lo < lt - 1:
                stack.append((lo, lt - 1))

    return [row for _, row in pairs]


def radix_sort_int(
    records: Sequence[dict[str, Any]],
    key_fn: Callable[[dict[str, Any]], int],
    ascending: bool = True,
) -> list[dict[str, Any]]:
    """LSD Radix Sort (base 256) for integer keys. Runs in O(d * (n + 256)) linear time."""
    n = len(records)
    if n <= 1:
        return list(records)

    pairs: list[tuple[int, dict[str, Any]]] = [(int(key_fn(row)), row) for row in records]
    min_val = min(p[0] for p in pairs)
    max_val = max(p[0] for p in pairs)

    if min_val == max_val:
        return [row for _, row in pairs]

    # Offset negative integers if any so all keys are non-negative
    offset = -min_val if min_val < 0 else 0
    if offset:
        pairs = [(k + offset, row) for k, row in pairs]
        max_shifted = max_val + offset
    else:
        max_shifted = max_val

    base = 256
    mask = base - 1
    shift = 0
    out: list[tuple[int, dict[str, Any]]] = [None] * n  # type: ignore[list-item]

    while (max_shifted >> shift) > 0:
        counts = [0] * base
        for k, _ in pairs:
            counts[(k >> shift) & mask] += 1

        # Prefix sums
        total = 0
        for b in range(base):
            c = counts[b]
            counts[b] = total
            total += c

        # Stable placement
        for item in pairs:
            digit = (item[0] >> shift) & mask
            out[counts[digit]] = item
            counts[digit] += 1

        pairs, out = out, pairs
        shift += 8

    if not ascending:
        # Stable descending reversal by key groups
        result: list[dict[str, Any]] = []
        idx = n - 1
        while idx >= 0:
            end_group = idx
            k = pairs[idx][0]
            while idx > 0 and pairs[idx - 1][0] == k:
                idx -= 1
            for g in range(idx, end_group + 1):
                result.append(pairs[g][1])
            idx -= 1
        return result

    return [row for _, row in pairs]


def select_best_sort_algorithm(column: str, is_integer_column: bool) -> str:
    """Automatically choose the most efficient sorting algorithm for a column."""
    if is_integer_column:
        return "radix_sort"
    return "timsort"


def sort_records(
    records: Sequence[dict[str, Any]],
    column: str,
    ascending: bool = True,
    algorithm: str = "auto",
    is_integer_column: bool = False,
) -> tuple[list[dict[str, Any]], SortAlgorithmMeta, float]:
    """Sort records using the chosen (or optimal) algorithm and return (sorted_list, meta, elapsed_ms)."""
    chosen = select_best_sort_algorithm(column, is_integer_column) if algorithm == "auto" else algorithm
    if chosen == "radix_sort" and not is_integer_column:
        chosen = "timsort"

    if chosen not in SORT_ALGORITHMS:
        raise ValueError(f"Unsupported sorting algorithm: {chosen}")

    key_fn = _make_key_extractor(column, numeric=is_integer_column)
    t0 = time.perf_counter()

    if chosen == "timsort":
        sorted_rows = timsort(records, key_fn=key_fn, ascending=ascending)
    elif chosen == "radix_sort":
        sorted_rows = radix_sort_int(records, key_fn=key_fn, ascending=ascending)
    elif chosen == "quicksort_3way":
        sorted_rows = quicksort_3way(records, key_fn=key_fn, ascending=ascending)
    elif chosen == "merge_sort":
        sorted_rows = merge_sort(records, key_fn=key_fn, ascending=ascending)
    else:
        raise ValueError(f"Unsupported sorting algorithm: {chosen}")

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return sorted_rows, SORT_ALGORITHMS[chosen], elapsed_ms
