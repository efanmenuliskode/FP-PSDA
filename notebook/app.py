"""Streamlit Application for Clean Dataset Sorting & Searching Backend."""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import streamlit as st

from backend.engine import (
    CatalogBackend,
    DEFAULT_DATA_URL,
    EXACT_SEARCH_COLUMNS,
    INTEGER_COLUMNS,
    KEYWORD_SEARCH_FIELDS,
    PREFIX_SEARCH_COLUMNS,
    RANGE_SEARCH_COLUMNS,
    SORTABLE_COLUMNS,
)
from backend.searching import SEARCH_ALGORITHMS
from backend.sorting import SORT_ALGORITHMS

DISPLAY_COLUMNS = [
    "show_id",
    "type",
    "title",
    "director",
    "country",
    "release_year",
    "rating",
    "duration",
    "date_added",
    "listed_in",
]

st.set_page_config(
    page_title="FP-PSDA — Sorting & Searching Backend",
    page_icon="⚡",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_resource(show_spinner="Memuat dataset & membangun indeks pencarian efisien...")
def load_backend(use_remote_url: bool = False) -> CatalogBackend:
    if use_remote_url:
        return CatalogBackend(DEFAULT_DATA_URL)
    return CatalogBackend()


def format_duration(elapsed_ms: float) -> str:
    if elapsed_ms < 1.0:
        return f"{elapsed_ms * 1000.0:.2f} µs"
    return f"{elapsed_ms:.3f} ms"


def render_result_table(df: pd.DataFrame, key_prefix: str) -> None:
    if df.empty:
        st.info("Tidak ada data yang cocok dengan kriteria pencarian.")
        return

    show_cols = [c for c in DISPLAY_COLUMNS if c in df.columns]
    st.dataframe(df[show_cols], width="stretch", height=420, hide_index=True)

    col_dl, col_detail = st.columns([1, 2])
    with col_dl:
        csv_bytes = df.to_csv(index=False).encode("utf-8")
        st.download_button(
            label="Unduh Hasil (CSV)",
            data=csv_bytes,
            file_name=f"{key_prefix}_result.csv",
            mime="text/csv",
            key=f"dl_{key_prefix}",
        )

    with col_detail:
        if "title" in df.columns and "show_id" in df.columns:
            sample_rows = df.head(100)
            options = [f"{r['show_id']} — {r['title']}" for _, r in sample_rows.iterrows()]
            selected = st.selectbox(
                "Lihat detail lengkap (maks. 100 hasil pertama):",
                options=options,
                key=f"detail_{key_prefix}",
            )
            idx = options.index(selected)
            row = sample_rows.iloc[idx]
            with st.expander(f"Detail: {row['title']} ({row['release_year']})", expanded=False):
                st.markdown(
                    f"**Show ID:** `{row['show_id']}` | **Tipe:** `{row['type']}` | "
                    f"**Rating:** `{row['rating']}` | **Durasi:** `{row['duration']}` | "
                    f"**Ditambahkan:** `{row['date_added']}`"
                )
                st.markdown(f"**Sutradara:** {row['director']}")
                st.markdown(f"**Negara:** {row['country']}")
                st.markdown(f"**Genre:** {row['listed_in']}")
                st.markdown(f"**Pemeran:** {row['cast']}")
                st.markdown(f"**Deskripsi:** {row['description']}")


def main() -> None:
    # ------------------------------------------------------------------
    # SIDEBAR
    # ------------------------------------------------------------------
    st.sidebar.title("⚡ FP-PSDA Backend")
    st.sidebar.caption("Struktur Data & Algoritma Efisien")

    data_mode = st.sidebar.radio(
        "Sumber Dataset",
        options=["Otomatis (Lokal Repo -> GitHub)", "GitHub Raw URL"],
        index=0,
        help="Otomatis membaca data/data_clean.csv di repo, lalu fallback ke GitHub raw URL jika file lokal belum ada.",
    )
    backend = load_backend(use_remote_url=(data_mode == "GitHub Raw URL"))

    source_badge = (
        f"Lokal: `{Path(backend.data_source).name}`"
        if backend.source_type == "local_file"
        else "Remote: `GitHub Raw URL`"
    )
    st.sidebar.caption(f"Aktif: {source_badge}")
    st.sidebar.metric("Total Data Clean", f"{backend.total_records:,}")
    st.sidebar.metric("Waktu Build Indeks", f"{backend.index_build_ms:.1f} ms")
    st.sidebar.caption(
        "Indeks aktif: Custom Hash Table, Sorted Index (Radix/Timsort), Trie, & Inverted Index."
    )

    st.sidebar.divider()
    st.sidebar.subheader("Filter Global (Tab Sorting)")
    media_type = st.sidebar.selectbox("Tipe Konten", options=["All", "Movie", "TV Show"])
    all_ratings = backend.get_unique_values("rating")
    selected_ratings = st.sidebar.multiselect("Rating", options=all_ratings, default=[])
    min_yr, max_yr = backend.get_numeric_bounds("release_year")
    year_range = st.sidebar.slider(
        "Rentang Tahun Rilis",
        min_value=min_yr,
        max_value=max_yr,
        value=(min_yr, max_yr),
    )

    # ------------------------------------------------------------------
    # HEADER
    # ------------------------------------------------------------------
    st.title("⚡ Backend Sorting & Searching — Clean Netflix Dataset")
    st.caption(
        "Implementasi manual algoritma paling efisien dari nol: "
        "**Timsort**, **LSD Radix Sort**, **3-Way Quick Sort**, **Merge Sort**, "
        "**Custom Hash Table**, **Binary Search**, **Interpolation Search**, **Trie**, dan **Inverted Index**."
    )

    tab_search, tab_sort, tab_bench, tab_eda = st.tabs(
        [
            "🔍 Searching Engine",
            "📊 Sorting Engine",
            "⏱️ Benchmark & Kompleksitas",
            "📁 Ringkasan Dataset",
        ]
    )

    # ------------------------------------------------------------------
    # TAB 1: SEARCHING ENGINE
    # ------------------------------------------------------------------
    with tab_search:
        st.subheader("Mesin Pencarian Terindeks")
        mode = st.radio(
            "Pilih Mode Pencarian:",
            options=[
                "Keyword / Full-Text (Inverted Index — O(t + k))",
                "Prefix / Autocomplete (Trie — O(m + k))",
                "Exact Match (Hash Table O(1) / Interpolation / Binary)",
                "Range Search (Binary Search Bounds — O(log n + k))",
            ],
            horizontal=True,
        )

        result = None

        if mode.startswith("Keyword"):
            c1, c2, c3 = st.columns([3, 1.5, 1.2])
            with c1:
                kw_query = st.text_input(
                    "Kata Kunci (bisa multi-kata)",
                    value="crime international",
                    placeholder="Contoh: comedy india, spider man, documentary...",
                )
            with c2:
                kw_field = st.selectbox("Kolom Target", options=list(KEYWORD_SEARCH_FIELDS), index=0)
            with c3:
                kw_logic = st.selectbox("Logika Multi-Kata", options=["AND (Semua kata)", "OR (Salah satu)"])

            if kw_query.strip():
                result = backend.search_keyword(
                    query=kw_query,
                    field=kw_field,
                    match_all=kw_logic.startswith("AND"),
                )

        elif mode.startswith("Prefix"):
            c1, c2, c3 = st.columns([3, 1.5, 1.2])
            with c1:
                prefix_query = st.text_input(
                    "Awalan (Prefix)",
                    value="The ",
                    placeholder="Contoh: Blood, Str, United, Comed...",
                )
            with c2:
                prefix_col = st.selectbox("Kolom Trie", options=list(PREFIX_SEARCH_COLUMNS), index=0)
            with c3:
                prefix_limit = st.number_input("Batas Hasil (0 = semua)", min_value=0, max_value=5000, value=200, step=50)

            if prefix_query.strip():
                result = backend.search_prefix(
                    column=prefix_col,
                    prefix=prefix_query,
                    limit=None if prefix_limit == 0 else int(prefix_limit),
                )

        elif mode.startswith("Exact"):
            c1, c2, c3 = st.columns([1.5, 2.5, 2])
            with c1:
                exact_col = st.selectbox("Kolom", options=list(EXACT_SEARCH_COLUMNS), index=0)
            default_val = {
                "show_id": "s100",
                "show_id_num": "100",
                "title": "Kota Factory",
                "release_year": "2020",
                "rating": "TV-MA",
                "type": "Movie",
                "date_added": "2021-09-24",
                "duration_value": "90",
                "country": "Indonesia",
                "director": "Mike Flanagan",
            }.get(exact_col, "")
            with c2:
                exact_query = st.text_input("Nilai Exact Match", value=default_val)
            with c3:
                algo_choices = (
                    ["auto", "hash_table", "interpolation_search", "binary_search", "linear_search"]
                    if exact_col in INTEGER_COLUMNS
                    else ["auto", "hash_table", "binary_search", "linear_search"]
                )
                exact_algo = st.selectbox(
                    "Algoritma",
                    options=algo_choices,
                    format_func=lambda a: (
                        "Auto (Paling Efisien — Hash Table O(1))"
                        if a == "auto"
                        else SEARCH_ALGORITHMS[a].display_name
                    ),
                )

            if exact_query.strip():
                result = backend.search_exact(column=exact_col, query=exact_query, algorithm=exact_algo)

        else:  # Range Search
            c1, c2, c3 = st.columns([1.5, 2, 2])
            with c1:
                range_col = st.selectbox("Kolom Rentang", options=list(RANGE_SEARCH_COLUMNS), index=0)

            if range_col in INTEGER_COLUMNS:
                lo_b, hi_b = backend.get_numeric_bounds(range_col)
                with c2:
                    min_v = st.number_input("Nilai Minimum", min_value=lo_b, max_value=hi_b, value=max(lo_b, hi_b - 5))
                with c3:
                    max_v = st.number_input("Nilai Maksimum", min_value=lo_b, max_value=hi_b, value=hi_b)
            else:
                lo_d, hi_d = backend.get_date_bounds()
                with c2:
                    min_v = st.text_input("Tanggal Mulai (YYYY-MM-DD)", value="2021-01-01")
                with c3:
                    max_v = st.text_input("Tanggal Akhir (YYYY-MM-DD)", value=hi_d)

            result = backend.search_range(column=range_col, min_val=min_v, max_val=max_v)

        # Optional post-search sorting
        if result is not None:
            if "error" in result.metadata:
                st.error(result.metadata["error"])
            else:
                with st.expander("Urutkan Hasil Pencarian (Opsional)", expanded=False):
                    sc1, sc2, sc3 = st.columns([2, 1.5, 1.5])
                    with sc1:
                        post_sort_col = st.selectbox(
                            "Urutkan berdasarkan",
                            options=["(Tanpa pengurutan ulang)", *SORTABLE_COLUMNS],
                            key="post_sort_col",
                        )
                    with sc2:
                        post_sort_dir = st.radio(
                            "Arah", options=["Ascending", "Descending"], horizontal=True, key="post_sort_dir"
                        )
                    with sc3:
                        post_sort_algo = st.selectbox(
                            "Algoritma Sort",
                            options=["auto", "timsort", "radix_sort", "quicksort_3way", "merge_sort"],
                            key="post_sort_algo",
                        )

                display_records = result.records
                sort_note = None
                if post_sort_col != "(Tanpa pengurutan ulang)" and display_records:
                    post_res = backend.sort(
                        column=post_sort_col,
                        ascending=(post_sort_dir == "Ascending"),
                        algorithm=post_sort_algo,
                        records=display_records,
                    )
                    display_records = post_res.records
                    sort_note = f"Diurutkan dengan **{post_res.algorithm_name}** dalam `{format_duration(post_res.elapsed_ms)}`"

                m1, m2, m3, m4 = st.columns(4)
                m1.metric("Hasil Ditemukan", f"{len(display_records):,}")
                m2.metric("Waktu Eksekusi Search", format_duration(result.elapsed_ms))
                m3.metric("Algoritma", result.algorithm_name)
                m4.metric("Kompleksitas", result.complexity)

                if sort_note:
                    st.caption(sort_note)

                render_result_table(pd.DataFrame(display_records), key_prefix="search")

    # ------------------------------------------------------------------
    # TAB 2: SORTING ENGINE
    # ------------------------------------------------------------------
    with tab_sort:
        st.subheader("Mesin Pengurutan Efisien")
        filtered_records = backend.filter_records(
            media_type=media_type,
            ratings=selected_ratings,
            year_range=year_range,
        )

        sc1, sc2, sc3 = st.columns([2, 1.5, 2.5])
        with sc1:
            sort_col = st.selectbox("Kolom Pengurutan", options=list(SORTABLE_COLUMNS), index=2)
        with sc2:
            sort_order = st.radio("Urutan", options=["Ascending (A-Z / Kecil-Besar)", "Descending (Z-A / Besar-Kecil)"])
        with sc3:
            is_int_col = sort_col in INTEGER_COLUMNS
            sort_algo_options = (
                ["auto", "radix_sort", "timsort", "quicksort_3way", "merge_sort"]
                if is_int_col
                else ["auto", "timsort", "quicksort_3way", "merge_sort"]
            )
            sort_algo = st.selectbox(
                "Algoritma Sorting",
                options=sort_algo_options,
                format_func=lambda a: (
                    f"Auto (Paling Efisien — {'LSD Radix Sort' if is_int_col else 'Timsort'})"
                    if a == "auto"
                    else SORT_ALGORITHMS[a].display_name
                ),
            )

        sort_res = backend.sort(
            column=sort_col,
            ascending=sort_order.startswith("Ascending"),
            algorithm=sort_algo,
            records=filtered_records,
        )

        k1, k2, k3, k4 = st.columns(4)
        k1.metric("Jumlah Data Diurutkan", f"{len(sort_res.records):,}")
        k2.metric("Waktu Eksekusi", format_duration(sort_res.elapsed_ms))
        k3.metric("Algoritma Terpilih", sort_res.algorithm_name)
        k4.metric("Stabil / Space", f"{'Ya' if sort_res.metadata['stable'] else 'Tidak'} | {sort_res.metadata['space']}")

        st.caption(
            f"**Kompleksitas:** {sort_res.complexity} (Best: {sort_res.metadata['best_case']}) — "
            f"{SORT_ALGORITHMS[sort_res.algorithm_key].description}"
        )

        render_result_table(sort_res.to_dataframe(), key_prefix="sort")

    # ------------------------------------------------------------------
    # TAB 3: BENCHMARK & COMPLEXITY ANALYSIS
    # ------------------------------------------------------------------
    with tab_bench:
        st.subheader("Benchmark Langsung pada Dataset (8,793 Baris)")

        b_left, b_right = st.columns(2)
        with b_left:
            st.markdown("#### 1. Benchmark Sorting")
            bench_sort_col = st.selectbox(
                "Pilih Kolom Sorting untuk Diuji",
                options=list(SORTABLE_COLUMNS),
                index=2,
                key="bench_sort_col",
            )
            bench_sort_asc = st.checkbox("Ascending", value=True, key="bench_sort_asc")
            if st.button("Jalankan Benchmark Sorting", type="primary"):
                bench_rows = backend.benchmark_sorting(column=bench_sort_col, ascending=bench_sort_asc)
                bench_df = pd.DataFrame(bench_rows)
                st.dataframe(bench_df.drop(columns=["algorithm_key"]), width="stretch", hide_index=True)
                chart_df = bench_df.set_index("Algoritma")[["Waktu (ms)"]]
                st.bar_chart(chart_df)

        with b_right:
            st.markdown("#### 2. Benchmark Searching vs Linear Scan")
            bench_search_col = st.selectbox(
                "Pilih Kolom Exact Search",
                options=list(EXACT_SEARCH_COLUMNS),
                index=1,
                key="bench_search_col",
            )
            default_bq = "4500" if bench_search_col == "show_id_num" else (
                "2020" if bench_search_col == "release_year" else (
                    "s4500" if bench_search_col == "show_id" else "Kota Factory"
                )
            )
            bench_query = st.text_input("Query Uji", value=default_bq, key="bench_query")
            if st.button("Jalankan Benchmark Exact Search", type="primary"):
                s_rows = backend.benchmark_exact_search(column=bench_search_col, query=bench_query, repeats=150)
                s_df = pd.DataFrame(s_rows)
                st.dataframe(s_df.drop(columns=["algorithm_key"]), width="stretch", hide_index=True)
                st.bar_chart(s_df.set_index("Algoritma")[["Rata-rata (µs)"]])

            st.markdown("#### 3. Benchmark Inverted Index vs Linear Full-Text")
            bench_kw = st.text_input("Kata Kunci Full-Text", value="murder detective", key="bench_kw")
            if st.button("Jalankan Benchmark Full-Text"):
                kw_rows = backend.benchmark_keyword_search(query=bench_kw, field="all", match_all=True, repeats=30)
                kw_df = pd.DataFrame(kw_rows)
                st.dataframe(kw_df, width="stretch", hide_index=True)

        st.divider()
        st.markdown("#### Referensi Kompleksitas Algoritma")
        ref_sort_df = pd.DataFrame(
            [
                {
                    "Algoritma": m.display_name,
                    "Best": m.best_case,
                    "Average": m.average_case,
                    "Worst": m.worst_case,
                    "Space": m.space_complexity,
                    "Stabil": "Ya" if m.stable else "Tidak",
                    "Keterangan": m.description,
                }
                for m in SORT_ALGORITHMS.values()
            ]
        )
        st.markdown("**Algoritma Sorting:**")
        st.dataframe(ref_sort_df, width="stretch", hide_index=True)

        ref_search_df = pd.DataFrame(
            [
                {
                    "Algoritma": m.display_name,
                    "Best": m.best_case,
                    "Average": m.average_case,
                    "Worst": m.worst_case,
                    "Space": m.space_complexity,
                    "Kasus Penggunaan": m.use_case,
                }
                for m in SEARCH_ALGORITHMS.values()
            ]
        )
        st.markdown("**Algoritma Searching:**")
        st.dataframe(ref_search_df, width="stretch", hide_index=True)

    # ------------------------------------------------------------------
    # TAB 4: DATASET OVERVIEW
    # ------------------------------------------------------------------
    with tab_eda:
        st.subheader("Ringkasan Dataset `data/data_clean.csv`")
        df = backend.df
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Total Baris", f"{len(df):,}")
        c2.metric("Movies", f"{(df['type'] == 'Movie').sum():,}")
        c3.metric("TV Shows", f"{(df['type'] == 'TV Show').sum():,}")
        c4.metric("Missing Values", f"{int(df.isna().sum().sum())}")

        ch1, ch2 = st.columns(2)
        with ch1:
            st.markdown("**Distribusi Rating**")
            st.bar_chart(df["rating"].value_counts())
        with ch2:
            st.markdown("**Jumlah Rilis per Tahun (2000–2021)**")
            yearly = df[df["release_year"] >= 2000]["release_year"].value_counts().sort_index()
            st.line_chart(yearly)

        st.markdown("**Cuplikan 20 Baris Pertama**")
        st.dataframe(df.head(20), width="stretch", hide_index=True)


if __name__ == "__main__":
    main()
