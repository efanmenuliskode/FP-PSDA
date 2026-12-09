"""Efficient searching algorithms and indexing data structures from scratch.

Data structures & algorithms implemented:
- CustomHashTable (Separate Chaining + FNV-1a): O(1) average exact match lookup.
- Binary Search (Lower/Upper Bound): O(log n + k) exact match (with duplicates) & range query.
- Interpolation Search: O(log log n) average for uniformly distributed numeric columns.
- Trie (Prefix Tree): O(m + k) prefix search / autocomplete.
- Inverted Index (Token Posting Lists + Sorted List Intersection): O(t + k) multi-keyword search.
- Linear Search (Baseline only, for benchmarking comparisons): O(n).
"""

from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Any, Sequence


@dataclass(frozen=True)
class SearchAlgorithmMeta:
    name: str
    display_name: str
    best_case: str
    average_case: str
    worst_case: str
    space_complexity: str
    use_case: str
    description: str


SEARCH_ALGORITHMS: dict[str, SearchAlgorithmMeta] = {
    "hash_table": SearchAlgorithmMeta(
        name="hash_table",
        display_name="Hash Table (Separate Chaining)",
        best_case="O(1)",
        average_case="O(1)",
        worst_case="O(n)",
        space_complexity="O(n)",
        use_case="Exact Match (ID, Judul, Rating, Tahun, dll.)",
        description=(
            "Struktur Hash Table kustom dengan fungsi hash FNV-1a dan dynamic rehashing "
            "(load factor <= 0.75) untuk pencarian exact match dalam waktu konstan rata-rata O(1)."
        ),
    ),
    "interpolation_search": SearchAlgorithmMeta(
        name="interpolation_search",
        display_name="Interpolation Search",
        best_case="O(1)",
        average_case="O(log log n)",
        worst_case="O(n)",
        space_complexity="O(n)",
        use_case="Exact Match Numerik Terdistribusi Seragam (show_id_num)",
        description=(
            "Memperkirakan posisi target secara proporsional terhadap nilai ujung array terurut. "
            "Sangat efisien O(log log n) untuk data numerik yang terdistribusi merata seperti show_id_num."
        ),
    ),
    "binary_search": SearchAlgorithmMeta(
        name="binary_search",
        display_name="Binary Search (Lower/Upper Bound)",
        best_case="O(1)",
        average_case="O(log n + k)",
        worst_case="O(log n + k)",
        space_complexity="O(n)",
        use_case="Exact Match (termasuk duplikat) & Range Search",
        description=(
            "Pencarian biner pada indeks terurut dengan teknik lower_bound & upper_bound "
            "untuk menemukan semua duplikat atau rentang nilai [min, max] secara presisi."
        ),
    ),
    "trie": SearchAlgorithmMeta(
        name="trie",
        display_name="Trie (Prefix Tree)",
        best_case="O(m)",
        average_case="O(m + k)",
        worst_case="O(m + k)",
        space_complexity="O(Σ·L)",
        use_case="Prefix Search / Autocomplete (Judul, Sutradara, Negara)",
        description=(
            "Pohon prefiks (Prefix Tree) yang menelusuri karakter demi karakter sepanjang query m "
            "tanpa memindai keseluruhan dataset."
        ),
    ),
    "inverted_index": SearchAlgorithmMeta(
        name="inverted_index",
        display_name="Inverted Index (Posting List Intersection)",
        best_case="O(t)",
        average_case="O(t + k)",
        worst_case="O(t·n)",
        space_complexity="O(T)",
        use_case="Multi-Keyword / Full-Text Search (Title, Cast, Genre, Deskripsi)",
        description=(
            "Indeks terbalik berbasis token (seperti mesin pencari modern) yang memetakan setiap kata "
            "ke daftar ID terurut, lalu menggabungkan multi-kata dengan two-pointer intersection."
        ),
    ),
    "linear_search": SearchAlgorithmMeta(
        name="linear_search",
        display_name="Linear Search (Baseline Pembanding)",
        best_case="O(1)",
        average_case="O(n)",
        worst_case="O(n)",
        space_complexity="O(1)",
        use_case="Baseline Benchmark",
        description=(
            "Pemindaian sekuensial O(n) yang hanya digunakan sebagai pembanding benchmark "
            "untuk membuktikan keunggulan efisiensi algoritma indeks."
        ),
    ),
}


_TOKEN_PATTERN = re.compile(r"[a-z0-9]+")


def tokenize(text: str) -> list[str]:
    """Normalize text into lowercase alphanumeric tokens."""
    return _TOKEN_PATTERN.findall(text.casefold())


def _fnv1a_hash(key: Any) -> int:
    """Compute deterministic 64-bit FNV-1a hash for string or integer keys."""
    if isinstance(key, int):
        # Mix integer bits (SplitMix64-inspired finalizer)
        x = (key + 0x9E3779B97F4A7C15) & 0xFFFFFFFFFFFFFFFF
        x = ((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9) & 0xFFFFFFFFFFFFFFFF
        x = ((x ^ (x >> 27)) * 0x94D049BB133111EB) & 0xFFFFFFFFFFFFFFFF
        return x ^ (x >> 31)

    h = 0xCBF29CE484222325
    for byte in str(key).encode("utf-8"):
        h ^= byte
        h = (h * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return h


class CustomHashTable:
    """Separate-chaining hash table mapping normalized keys to lists of record indices."""

    def __init__(self, initial_capacity: int = 16) -> None:
        cap = 16
        while cap < initial_capacity:
            cap <<= 1
        self._capacity = cap
        self._mask = cap - 1
        self._buckets: list[list[tuple[Any, list[int]]]] = [[] for _ in range(cap)]
        self._size = 0

    def _resize(self) -> None:
        new_cap = self._capacity << 1
        new_mask = new_cap - 1
        new_buckets: list[list[tuple[Any, list[int]]]] = [[] for _ in range(new_cap)]
        for bucket in self._buckets:
            for key, indices in bucket:
                idx = _fnv1a_hash(key) & new_mask
                new_buckets[idx].append((key, indices))
        self._capacity = new_cap
        self._mask = new_mask
        self._buckets = new_buckets

    def insert(self, key: Any, record_idx: int) -> None:
        """Append record_idx under key in O(1) amortized time."""
        bucket_idx = _fnv1a_hash(key) & self._mask
        bucket = self._buckets[bucket_idx]
        for k, indices in bucket:
            if k == key:
                indices.append(record_idx)
                return
        bucket.append((key, [record_idx]))
        self._size += 1
        if self._size * 4 > self._capacity * 3:  # Load factor > 0.75
            self._resize()

    def get(self, key: Any) -> list[int]:
        """Lookup list of record indices for exact key in O(1) average time."""
        bucket = self._buckets[_fnv1a_hash(key) & self._mask]
        for k, indices in bucket:
            if k == key:
                return indices
        return []

    def __len__(self) -> int:
        return self._size


class TrieNode:
    """Compact node for Prefix Tree."""

    __slots__ = ("children", "record_indices")

    def __init__(self) -> None:
        self.children: dict[str, TrieNode] = {}
        self.record_indices: list[int] = []


class TrieIndex:
    """Prefix Tree (Trie) for O(m + k) prefix / autocomplete lookup."""

    def __init__(self) -> None:
        self._root = TrieNode()

    def insert(self, text: str, record_idx: int) -> None:
        """Insert a normalized string into the Trie."""
        normalized = text.strip().casefold()
        if not normalized:
            return
        node = self._root
        for ch in normalized:
            nxt = node.children.get(ch)
            if nxt is None:
                nxt = TrieNode()
                node.children[ch] = nxt
            node = nxt
        node.record_indices.append(record_idx)

    def search_prefix(self, prefix: str, limit: int | None = None) -> list[int]:
        """Return record indices whose indexed string starts with prefix in O(m + k)."""
        normalized = prefix.strip().casefold()
        if not normalized:
            return []

        node = self._root
        for ch in normalized:
            node = node.children.get(ch)  # type: ignore[assignment]
            if node is None:
                return []

        results: list[int] = []
        seen: set[int] = set()
        stack: list[TrieNode] = [node]

        while stack:
            current = stack.pop()
            if current.record_indices:
                for idx in current.record_indices:
                    if idx not in seen:
                        seen.add(idx)
                        results.append(idx)
                        if limit is not None and len(results) >= limit:
                            return results
            if current.children:
                # Reverse key order so alphabetical traversal happens first on LIFO stack
                for ch in sorted(current.children.keys(), reverse=True):
                    stack.append(current.children[ch])

        return results


class InvertedIndex:
    """Token-based inverted index backed by CustomHashTable for fast multi-keyword search."""

    def __init__(self, initial_capacity: int = 4096) -> None:
        self._postings = CustomHashTable(initial_capacity=initial_capacity)

    def add_document(self, text: str, record_idx: int) -> None:
        """Index unique tokens of text for a record (record_idx must be inserted in ascending order)."""
        seen_tokens: set[str] = set()
        for token in tokenize(text):
            if token not in seen_tokens:
                seen_tokens.add(token)
                self._postings.insert(token, record_idx)

    @staticmethod
    def _intersect_sorted(a: list[int], b: list[int]) -> list[int]:
        """Two-pointer intersection of two strictly ascending posting lists: O(|a| + |b|)."""
        i = 0
        j = 0
        la = len(a)
        lb = len(b)
        out: list[int] = []
        while i < la and j < lb:
            va = a[i]
            vb = b[j]
            if va == vb:
                out.append(va)
                i += 1
                j += 1
            elif va < vb:
                i += 1
            else:
                j += 1
        return out

    @staticmethod
    def _union_sorted(a: list[int], b: list[int]) -> list[int]:
        """Two-pointer union of two strictly ascending posting lists."""
        i = 0
        j = 0
        la = len(a)
        lb = len(b)
        out: list[int] = []
        while i < la and j < lb:
            va = a[i]
            vb = b[j]
            if va == vb:
                out.append(va)
                i += 1
                j += 1
            elif va < vb:
                out.append(va)
                i += 1
            else:
                out.append(vb)
                j += 1
        if i < la:
            out.extend(a[i:])
        if j < lb:
            out.extend(b[j:])
        return out

    def search(self, query: str, match_all: bool = True) -> list[int]:
        """Search multi-keyword query using sorted posting-list intersection (AND) or union (OR)."""
        tokens = tokenize(query)
        if not tokens:
            return []

        unique_tokens = list(dict.fromkeys(tokens))
        posting_lists = [self._postings.get(tok) for tok in unique_tokens]

        if match_all:
            if any(not pl for pl in posting_lists):
                return []
            # Sort by shortest posting list first to minimize intersection work
            posting_lists.sort(key=len)
            result = posting_lists[0]
            for pl in posting_lists[1:]:
                result = self._intersect_sorted(result, pl)
                if not result:
                    return []
            return list(result)

        # Match ANY token (OR)
        non_empty = [pl for pl in posting_lists if pl]
        if not non_empty:
            return []
        result = non_empty[0]
        for pl in non_empty[1:]:
            result = self._union_sorted(result, pl)
        return list(result)


def binary_search_lower_bound(sorted_keys: Sequence[Any], target: Any) -> int:
    """Return leftmost index i where sorted_keys[i] >= target in O(log n)."""
    lo = 0
    hi = len(sorted_keys)
    while lo < hi:
        mid = (lo + hi) >> 1
        if sorted_keys[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo


def binary_search_upper_bound(sorted_keys: Sequence[Any], target: Any) -> int:
    """Return leftmost index i where sorted_keys[i] > target in O(log n)."""
    lo = 0
    hi = len(sorted_keys)
    while lo < hi:
        mid = (lo + hi) >> 1
        if sorted_keys[mid] <= target:
            lo = mid + 1
        else:
            hi = mid
    return lo


def binary_search_exact(
    sorted_keys: Sequence[Any],
    sorted_indices: Sequence[int],
    target: Any,
) -> list[int]:
    """Return all record indices matching target exactly using Binary Search in O(log n + k)."""
    left = binary_search_lower_bound(sorted_keys, target)
    if left >= len(sorted_keys) or sorted_keys[left] != target:
        return []
    right = binary_search_upper_bound(sorted_keys, target)
    return list(sorted_indices[left:right])


def binary_search_range(
    sorted_keys: Sequence[Any],
    sorted_indices: Sequence[int],
    min_val: Any,
    max_val: Any,
) -> list[int]:
    """Return all record indices where min_val <= key <= max_val in O(log n + k)."""
    if min_val > max_val:
        return []
    left = binary_search_lower_bound(sorted_keys, min_val)
    right = binary_search_upper_bound(sorted_keys, max_val)
    return list(sorted_indices[left:right])


def interpolation_search_exact(
    sorted_keys: Sequence[int],
    sorted_indices: Sequence[int],
    target: int,
) -> list[int]:
    """Interpolation Search on sorted numeric array: O(log log n) average for uniform data."""
    n = len(sorted_keys)
    if n == 0:
        return []

    lo = 0
    hi = n - 1
    found_pos = -1

    while lo <= hi and sorted_keys[lo] <= target <= sorted_keys[hi]:
        low_val = sorted_keys[lo]
        high_val = sorted_keys[hi]

        if low_val == high_val:
            if low_val == target:
                found_pos = lo
            break

        # Linear interpolation probe
        pos = lo + ((target - low_val) * (hi - lo)) // (high_val - low_val)
        val = sorted_keys[pos]

        if val == target:
            found_pos = pos
            break
        if val < target:
            lo = pos + 1
        else:
            hi = pos - 1

    if found_pos == -1:
        return []

    # Expand to collect any duplicate keys around found_pos
    left = found_pos
    while left > 0 and sorted_keys[left - 1] == target:
        left -= 1
    right = found_pos + 1
    while right < n and sorted_keys[right] == target:
        right += 1

    return list(sorted_indices[left:right])


def linear_search_exact(
    records: Sequence[dict[str, Any]],
    column: str,
    target: Any,
    numeric: bool = False,
) -> list[int]:
    """Baseline O(n) linear scan for benchmark comparison only."""
    matches: list[int] = []
    if numeric:
        for idx, row in enumerate(records):
            if row[column] == target:
                matches.append(idx)
    else:
        target_norm = str(target).strip().casefold()
        for idx, row in enumerate(records):
            if str(row[column]).strip().casefold() == target_norm:
                matches.append(idx)
    return matches
