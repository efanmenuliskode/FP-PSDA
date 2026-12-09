"""High-level Catalog Backend Engine powering sorting, searching, and benchmarking."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import time
from typing import Any, Sequence

import pandas as pd

from .searching import (
    CustomHashTable,
    InvertedIndex,
    SEARCH_ALGORITHMS,
    SearchAlgorithmMeta,
    TrieIndex,
    binary_search_exact,
    binary_search_range,
    interpolation_search_exact,
    linear_search_exact,
    tokenize,
)
from .sorting import (
    SORT_ALGORITHMS,
    SortAlgorithmMeta,
    radix_sort_int,
    sort_records,
    timsort,
)


PROJECT_ROOT: Path = Path(__file__).resolve().parent.parent
DEFAULT_DATA_URL: str = (
    "https://raw.githubusercontent.com/fhhmiii/FP-PSDA/refs/heads/main/data/data_clean.csv"
)
DEFAULT_LOCAL_CANDIDATES: tuple[Path, ...] = (
    PROJECT_ROOT / "data" / "data_clean.csv",
    PROJECT_ROOT / "data_clean.csv",
)


def _is_remote_url(source: str | Path) -> bool:
    s = str(source).strip().lower()
    return s.startswith("http://") or s.startswith("https://")


def resolve_data_source(csv_source: str | Path | None = None) -> tuple[str | Path, str]:
    """Resolve dataset location: repo data/data_clean.csv -> ./data_clean.csv -> GitHub raw URL."""
    if csv_source is not None:
        if _is_remote_url(csv_source):
            return str(csv_source).strip(), "remote_url"
        path = Path(csv_source)
        if not path.exists():
            raise FileNotFoundError(f"Dataset not found: {path}")
        return path, "local_file"

    for candidate in DEFAULT_LOCAL_CANDIDATES:
        if candidate.exists():
            return candidate, "local_file"

    return DEFAULT_DATA_URL, "remote_url"


INTEGER_COLUMNS: frozenset[str] = frozenset({"release_year", "duration_value", "show_id_num"})
UNIFORM_NUMERIC_COLUMNS: frozenset[str] = frozenset({"show_id_num"})
SORTABLE_COLUMNS: tuple[str, ...] = (
    "show_id_num",
    "title",
    "release_year",
    "date_added",
    "duration_value",
    "rating",
    "type",
    "country",
    "director",
)
EXACT_SEARCH_COLUMNS: tuple[str, ...] = (
    "show_id",
    "show_id_num",
    "title",
    "release_year",
    "rating",
    "type",
    "date_added",
    "duration_value",
    "country",
    "director",
)
RANGE_SEARCH_COLUMNS: tuple[str, ...] = (
    "release_year",
    "duration_value",
    "show_id_num",
    "date_added",
)
PREFIX_SEARCH_COLUMNS: tuple[str, ...] = (
    "title",
    "director",
    "country",
    "listed_in",
)
KEYWORD_SEARCH_FIELDS: tuple[str, ...] = (
    "all",
    "title",
    "director",
    "cast",
    "country",
    "listed_in",
    "description",
)
MULTI_VALUE_COLUMNS: frozenset[str] = frozenset({"country", "listed_in", "director"})


@dataclass
class OperationResult:
    """Standardized response envelope returned by backend operations."""

    records: list[dict[str, Any]]
    algorithm_key: str
    algorithm_name: str
    complexity: str
    elapsed_ms: float
    total_scanned_or_indexed: int
    metadata: dict[str, Any]

    def to_dataframe(self, columns: Sequence[str] | None = None) -> pd.DataFrame:
        if not self.records:
            return pd.DataFrame(columns=list(columns) if columns else [])
        df = pd.DataFrame(self.records)
        if columns:
            existing = [c for c in columns if c in df.columns]
            return df[existing]
        return df


class CatalogBackend:
    """In-memory data engine with pre-built Hash, Sorted, Trie, and Inverted indices."""

    def __init__(self, csv_path: str | Path | None = None) -> None:
        resolved_source, source_type = resolve_data_source(csv_path)
        self.csv_path: str | Path = resolved_source
        self.data_source: str = str(resolved_source)
        self.source_type: str = source_type

        t0 = time.perf_counter()
        self.df: pd.DataFrame = pd.read_csv(resolved_source)
        self.records: list[dict[str, Any]] = self.df.to_dict(orient="records")
        self.columns: list[str] = list(self.df.columns)
        self.total_records: int = len(self.records)

        # Pre-built search indices
        self._hash_indices: dict[str, CustomHashTable] = {}
        self._sorted_indices: dict[str, tuple[list[Any], list[int]]] = {}
        self._trie_indices: dict[str, TrieIndex] = {}
        self._inverted_indices: dict[str, InvertedIndex] = {}

        self._build_indices()
        self.index_build_ms: float = (time.perf_counter() - t0) * 1000.0

    def _normalize_value(self, column: str, value: Any) -> Any:
        if column in INTEGER_COLUMNS:
            return int(value)
        return str(value).strip().casefold()

    def _build_indices(self) -> None:
        n = self.total_records

        # 1. Hash Tables for O(1) exact lookups
        for col in EXACT_SEARCH_COLUMNS:
            table = CustomHashTable(initial_capacity=max(32, n // 2))
            is_int = col in INTEGER_COLUMNS
            for idx, row in enumerate(self.records):
                key = int(row[col]) if is_int else str(row[col]).strip().casefold()
                table.insert(key, idx)
            self._hash_indices[col] = table

        # 2. Sorted parallel arrays (built with our own Radix Sort / Timsort) for Binary & Interpolation Search
        indexed_rows = [{"_idx": i, **row} for i, row in enumerate(self.records)]
        sorted_cols = tuple(dict.fromkeys(EXACT_SEARCH_COLUMNS + RANGE_SEARCH_COLUMNS))
        for col in sorted_cols:
            is_int = col in INTEGER_COLUMNS
            if is_int:
                sorted_rows = radix_sort_int(indexed_rows, key_fn=lambda r, c=col: int(r[c]), ascending=True)
                keys = [int(r[col]) for r in sorted_rows]
            else:
                sorted_rows = timsort(
                    indexed_rows,
                    key_fn=lambda r, c=col: str(r[c]).strip().casefold(),
                    ascending=True,
                )
                keys = [str(r[col]).strip().casefold() for r in sorted_rows]
            indices = [int(r["_idx"]) for r in sorted_rows]
            self._sorted_indices[col] = (keys, indices)

        # 3. Trie (Prefix Tree) indices for O(m + k) autocomplete / prefix search
        for col in PREFIX_SEARCH_COLUMNS:
            trie = TrieIndex()
            is_multi = col in MULTI_VALUE_COLUMNS
            for idx, row in enumerate(self.records):
                raw = str(row[col])
                trie.insert(raw, idx)
                if is_multi and "," in raw:
                    for part in raw.split(","):
                        trie.insert(part, idx)
            self._trie_indices[col] = trie

        # 4. Inverted Indices for O(t + k) multi-keyword full-text search
        text_fields = ("title", "director", "cast", "country", "listed_in", "description")
        all_index = InvertedIndex(initial_capacity=16384)
        for field in text_fields:
            field_index = InvertedIndex(initial_capacity=4096)
            for idx, row in enumerate(self.records):
                text = str(row[field])
                field_index.add_document(text, idx)
            self._inverted_indices[field] = field_index

        for idx, row in enumerate(self.records):
            combined = " ".join(str(row[f]) for f in text_fields)
            all_index.add_document(combined, idx)
        self._inverted_indices["all"] = all_index

    def get_unique_values(self, column: str) -> list[Any]:
        """Return sorted unique values of a column."""
        if column in INTEGER_COLUMNS:
            return sorted(int(v) for v in self.df[column].unique())
        return sorted(str(v) for v in self.df[column].unique())

    def get_numeric_bounds(self, column: str) -> tuple[int, int]:
        """Return (min, max) for an integer column using its sorted index in O(1)."""
        keys, _ = self._sorted_indices[column]
        return int(keys[0]), int(keys[-1])

    def get_date_bounds(self) -> tuple[str, str]:
        """Return (min_date, max_date) in YYYY-MM-DD using sorted index in O(1)."""
        keys, _ = self._sorted_indices["date_added"]
        return str(keys[0]), str(keys[-1])

    # ------------------------------------------------------------------
    # SORTING API
    # ------------------------------------------------------------------
    def sort(
        self,
        column: str,
        ascending: bool = True,
        algorithm: str = "auto",
        records: Sequence[dict[str, Any]] | None = None,
    ) -> OperationResult:
        """Sort dataset (or subset) using the optimal or specified sorting algorithm."""
        if column not in self.columns:
            raise ValueError(f"Unknown column: {column}")

        target_records = self.records if records is None else records
        is_int = column in INTEGER_COLUMNS
        sorted_rows, meta, elapsed_ms = sort_records(
            target_records,
            column=column,
            ascending=ascending,
            algorithm=algorithm,
            is_integer_column=is_int,
        )

        return OperationResult(
            records=sorted_rows,
            algorithm_key=meta.name,
            algorithm_name=meta.display_name,
            complexity=f"Avg: {meta.average_case} | Worst: {meta.worst_case}",
            elapsed_ms=elapsed_ms,
            total_scanned_or_indexed=len(target_records),
            metadata={
                "column": column,
                "ascending": ascending,
                "stable": meta.stable,
                "space": meta.space_complexity,
                "best_case": meta.best_case,
            },
        )

    # ------------------------------------------------------------------
    # SEARCHING API
    # ------------------------------------------------------------------
    def search_exact(
        self,
        column: str,
        query: Any,
        algorithm: str = "auto",
    ) -> OperationResult:
        """Exact match search using Hash Table O(1), Interpolation O(log log n), or Binary O(log n)."""
        if column not in EXACT_SEARCH_COLUMNS:
            raise ValueError(f"Column '{column}' is not indexed for exact search.")

        is_int = column in INTEGER_COLUMNS
        try:
            normalized_query = int(str(query).strip()) if is_int else str(query).strip().casefold()
        except ValueError:
            meta = SEARCH_ALGORITHMS["hash_table"]
            return OperationResult(
                records=[],
                algorithm_key=meta.name,
                algorithm_name=meta.display_name,
                complexity=meta.average_case,
                elapsed_ms=0.0,
                total_scanned_or_indexed=self.total_records,
                metadata={"error": f"Nilai '{query}' harus berupa bilangan bulat untuk kolom '{column}'."},
            )

        # Auto-select the most efficient algorithm
        if algorithm == "auto":
            chosen = "hash_table"
        else:
            chosen = algorithm

        if chosen == "interpolation_search" and not is_int:
            chosen = "binary_search"

        t0 = time.perf_counter()
        if chosen == "hash_table":
            matched_idx = self._hash_indices[column].get(normalized_query)
        elif chosen == "interpolation_search":
            keys, idxs = self._sorted_indices[column]
            matched_idx = interpolation_search_exact(keys, idxs, int(normalized_query))
        elif chosen == "binary_search":
            keys, idxs = self._sorted_indices[column]
            matched_idx = binary_search_exact(keys, idxs, normalized_query)
        elif chosen == "linear_search":
            matched_idx = linear_search_exact(self.records, column, normalized_query, numeric=is_int)
        else:
            raise ValueError(f"Unsupported exact search algorithm: {chosen}")
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        meta = SEARCH_ALGORITHMS[chosen]
        results = [self.records[i] for i in matched_idx]
        return OperationResult(
            records=results,
            algorithm_key=meta.name,
            algorithm_name=meta.display_name,
            complexity=f"Avg: {meta.average_case} | Worst: {meta.worst_case}",
            elapsed_ms=elapsed_ms,
            total_scanned_or_indexed=self.total_records,
            metadata={"column": column, "query": query, "matches": len(results)},
        )

    def search_prefix(
        self,
        column: str,
        prefix: str,
        limit: int | None = None,
    ) -> OperationResult:
        """Prefix / autocomplete search using Trie in O(m + k)."""
        if column not in PREFIX_SEARCH_COLUMNS:
            raise ValueError(f"Column '{column}' does not have a Trie index.")

        trie = self._trie_indices[column]
        t0 = time.perf_counter()
        matched_idx = trie.search_prefix(prefix, limit=limit)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        meta = SEARCH_ALGORITHMS["trie"]
        results = [self.records[i] for i in matched_idx]
        return OperationResult(
            records=results,
            algorithm_key=meta.name,
            algorithm_name=meta.display_name,
            complexity=f"Avg: {meta.average_case} | Space: {meta.space_complexity}",
            elapsed_ms=elapsed_ms,
            total_scanned_or_indexed=self.total_records,
            metadata={"column": column, "prefix": prefix, "matches": len(results)},
        )

    def search_keyword(
        self,
        query: str,
        field: str = "all",
        match_all: bool = True,
    ) -> OperationResult:
        """Multi-keyword full-text search using Inverted Index in O(t + k)."""
        if field not in KEYWORD_SEARCH_FIELDS:
            raise ValueError(f"Unsupported keyword search field: {field}")

        inv = self._inverted_indices[field]
        t0 = time.perf_counter()
        matched_idx = inv.search(query, match_all=match_all)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        meta = SEARCH_ALGORITHMS["inverted_index"]
        results = [self.records[i] for i in matched_idx]
        return OperationResult(
            records=results,
            algorithm_key=meta.name,
            algorithm_name=meta.display_name,
            complexity=f"Avg: {meta.average_case}",
            elapsed_ms=elapsed_ms,
            total_scanned_or_indexed=self.total_records,
            metadata={
                "field": field,
                "query": query,
                "mode": "AND" if match_all else "OR",
                "tokens": tokenize(query),
                "matches": len(results),
            },
        )

    def search_range(
        self,
        column: str,
        min_val: Any,
        max_val: Any,
    ) -> OperationResult:
        """Inclusive range search [min_val, max_val] using Binary Search bounds in O(log n + k)."""
        if column not in RANGE_SEARCH_COLUMNS:
            raise ValueError(f"Column '{column}' does not support range search.")

        is_int = column in INTEGER_COLUMNS
        lo_norm = int(min_val) if is_int else str(min_val).strip().casefold()
        hi_norm = int(max_val) if is_int else str(max_val).strip().casefold()

        keys, idxs = self._sorted_indices[column]
        t0 = time.perf_counter()
        matched_idx = binary_search_range(keys, idxs, lo_norm, hi_norm)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        meta = SEARCH_ALGORITHMS["binary_search"]
        results = [self.records[i] for i in matched_idx]
        return OperationResult(
            records=results,
            algorithm_key=meta.name,
            algorithm_name=meta.display_name,
            complexity=f"Avg/Worst: {meta.average_case}",
            elapsed_ms=elapsed_ms,
            total_scanned_or_indexed=self.total_records,
            metadata={
                "column": column,
                "min_val": min_val,
                "max_val": max_val,
                "matches": len(results),
            },
        )

    # ------------------------------------------------------------------
    # COMBINED FILTER + SORT PIPELINE
    # ------------------------------------------------------------------
    def filter_records(
        self,
        media_type: str | None = None,
        ratings: Sequence[str] | None = None,
        year_range: tuple[int, int] | None = None,
    ) -> list[dict[str, Any]]:
        """Filter dataset using indexed lookups and set intersections."""
        candidate_sets: list[set[int]] = []

        if media_type and media_type != "All":
            idxs = self._hash_indices["type"].get(media_type.strip().casefold())
            candidate_sets.append(set(idxs))

        if ratings:
            rating_idxs: set[int] = set()
            for r in ratings:
                rating_idxs.update(self._hash_indices["rating"].get(r.strip().casefold()))
            candidate_sets.append(rating_idxs)

        if year_range is not None:
            min_y, max_y = year_range
            lo_bound, hi_bound = self.get_numeric_bounds("release_year")
            if min_y > lo_bound or max_y < hi_bound:
                keys, idxs = self._sorted_indices["release_year"]
                candidate_sets.append(set(binary_search_range(keys, idxs, min_y, max_y)))

        if not candidate_sets:
            return list(self.records)

        # Intersect starting from smallest candidate set
        candidate_sets.sort(key=len)
        matched = candidate_sets[0]
        for s in candidate_sets[1:]:
            matched = matched.intersection(s)

        return [self.records[i] for i in sorted(matched)]

    # ------------------------------------------------------------------
    # BENCHMARKING UTILITIES
    # ------------------------------------------------------------------
    def benchmark_sorting(
        self,
        column: str,
        ascending: bool = True,
    ) -> list[dict[str, Any]]:
        """Benchmark all applicable sorting algorithms on the full dataset."""
        is_int = column in INTEGER_COLUMNS
        algos = ["radix_sort", "timsort", "quicksort_3way", "merge_sort"] if is_int else [
            "timsort",
            "quicksort_3way",
            "merge_sort",
        ]

        results: list[dict[str, Any]] = []
        for algo in algos:
            res = self.sort(column=column, ascending=ascending, algorithm=algo)
            meta: SortAlgorithmMeta = SORT_ALGORITHMS[algo]
            results.append(
                {
                    "algorithm_key": algo,
                    "Algoritma": meta.display_name,
                    "Waktu (ms)": round(res.elapsed_ms, 3),
                    "Best Case": meta.best_case,
                    "Average Case": meta.average_case,
                    "Worst Case": meta.worst_case,
                    "Space": meta.space_complexity,
                    "Stabil": "Ya" if meta.stable else "Tidak",
                }
            )

        results.sort(key=lambda r: r["Waktu (ms)"])
        return results

    def benchmark_exact_search(
        self,
        column: str,
        query: Any,
        repeats: int = 100,
    ) -> list[dict[str, Any]]:
        """Benchmark exact search algorithms against baseline Linear Search O(n)."""
        is_int = column in INTEGER_COLUMNS
        algos = ["hash_table", "interpolation_search", "binary_search", "linear_search"] if is_int else [
            "hash_table",
            "binary_search",
            "linear_search",
        ]

        rows: list[dict[str, Any]] = []
        linear_us = 0.0

        for algo in algos:
            # Linear search is slower so fewer repeats are needed for accurate measurement
            n_runs = max(5, repeats // 10) if algo == "linear_search" else repeats
            total_ms = 0.0
            matches = 0
            for _ in range(n_runs):
                res = self.search_exact(column=column, query=query, algorithm=algo)
                total_ms += res.elapsed_ms
                matches = len(res.records)
            avg_us = (total_ms / n_runs) * 1000.0
            if algo == "linear_search":
                linear_us = avg_us

            meta: SearchAlgorithmMeta = SEARCH_ALGORITHMS[algo]
            rows.append(
                {
                    "algorithm_key": algo,
                    "Algoritma": meta.display_name,
                    "Rata-rata (µs)": round(avg_us, 3),
                    "Hasil Ditemukan": matches,
                    "Average Case": meta.average_case,
                    "Worst Case": meta.worst_case,
                }
            )

        for row in rows:
            avg_us = row["Rata-rata (µs)"]
            row["Speedup vs Linear"] = f"{(linear_us / avg_us):.1f}x" if avg_us > 0 and linear_us > 0 else "-"

        rows.sort(key=lambda r: r["Rata-rata (µs)"])
        return rows

    def benchmark_keyword_search(
        self,
        query: str,
        field: str = "all",
        match_all: bool = True,
        repeats: int = 50,
    ) -> list[dict[str, Any]]:
        """Benchmark Inverted Index vs naive Linear Full-Text Scan."""
        tokens = tokenize(query)
        text_fields = (
            ("title", "director", "cast", "country", "listed_in", "description")
            if field == "all"
            else (field,)
        )

        # 1. Inverted Index
        t0 = time.perf_counter()
        inv_matches = 0
        for _ in range(repeats):
            res = self.search_keyword(query=query, field=field, match_all=match_all)
            inv_matches = len(res.records)
        inv_ms = ((time.perf_counter() - t0) * 1000.0) / repeats

        # 2. Naive Linear Scan
        lin_runs = max(3, repeats // 10)
        t1 = time.perf_counter()
        lin_matches = 0
        for _ in range(lin_runs):
            count = 0
            for row in self.records:
                doc_tokens = set(tokenize(" ".join(str(row[f]) for f in text_fields)))
                if match_all:
                    ok = bool(tokens) and all(tok in doc_tokens for tok in tokens)
                else:
                    ok = any(tok in doc_tokens for tok in tokens)
                if ok:
                    count += 1
            lin_matches = count
        lin_ms = ((time.perf_counter() - t1) * 1000.0) / lin_runs

        speedup = f"{(lin_ms / inv_ms):.1f}x" if inv_ms > 0 else "-"
        return [
            {
                "Algoritma": "Inverted Index (Posting Lists)",
                "Rata-rata (ms)": round(inv_ms, 4),
                "Hasil Ditemukan": inv_matches,
                "Kompleksitas": "O(t + k)",
                "Speedup vs Linear": speedup,
            },
            {
                "Algoritma": "Linear Full-Text Scan (Baseline)",
                "Rata-rata (ms)": round(lin_ms, 4),
                "Hasil Ditemukan": lin_matches,
                "Kompleksitas": "O(n · L)",
                "Speedup vs Linear": "1.0x",
            },
        ]
