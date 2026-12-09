import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import os
from pathlib import Path
import threading
import time

from dotenv import load_dotenv
import pandas as pd
import requests

BASE_DIR = Path(__file__).resolve().parent
INPUT_PATH = BASE_DIR / "data" / "data_clean.csv"
CACHE_PATH = BASE_DIR / "data" / "posters_cache.csv"
OUTPUT_PATH = BASE_DIR / "data" / "data_clean_posters.csv"

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500"

_thread_local = threading.local()


def get_session() -> requests.Session:
    if not hasattr(_thread_local, "session"):
        _thread_local.session = requests.Session()
    return _thread_local.session


def tmdb_search(endpoint: str, params: dict, max_retries: int = 4) -> list[dict] | None:
    session = get_session()
    url = f"{TMDB_BASE_URL}/{endpoint}"
    for attempt in range(max_retries):
        try:
            resp = session.get(url, params=params, timeout=10)
            if resp.status_code == 429:
                wait = int(resp.headers.get("Retry-After", 2))
                time.sleep(wait + 0.2)
                continue
            resp.raise_for_status()
            return resp.json().get("results", [])
        except requests.RequestException:
            if attempt == max_retries - 1:
                return None
            time.sleep(0.5 * (attempt + 1))
    return None


def fetch_poster_for_row(show_id: str, media_type: str, title: str, release_year: int, api_key: str) -> tuple[str, str | None]:
    is_movie = media_type == "Movie"
    endpoint = "search/movie" if is_movie else "search/tv"
    year_key = "year" if is_movie else "first_air_date_year"

    base_params = {"api_key": api_key, "query": title, "include_adult": "false"}
    results = tmdb_search(endpoint, {**base_params, year_key: int(release_year)})
    if results is None:
        return show_id, None

    # Fallback tanpa filter tahun jika tidak ada hasil dengan poster
    if not any(r.get("poster_path") for r in results):
        fallback = tmdb_search(endpoint, base_params)
        if fallback is None:
            return show_id, None
        results = fallback

    for item in results:
        poster_path = item.get("poster_path")
        if poster_path:
            return show_id, f"{TMDB_IMAGE_BASE}{poster_path}"
    return show_id, ""


def load_cache(cache_path: Path) -> dict[str, str]:
    if not cache_path.exists():
        return {}
    cache_df = pd.read_csv(cache_path, dtype=str).fillna("")
    return dict(zip(cache_df["show_id"], cache_df["poster_url"]))


def save_cache(cache_path: Path, cache: dict[str, str]) -> None:
    cache_df = pd.DataFrame(
        [{"show_id": k, "poster_url": v} for k, v in cache.items()]
    )
    cache_df.to_csv(cache_path, index=False)


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch poster URLs from TMDB API.")
    parser.add_argument("--limit", type=int, default=0, help="Batasi jumlah baris untuk uji coba (0 = semua)")
    parser.add_argument("--workers", type=int, default=20, help="Jumlah worker paralel")
    args = parser.parse_args()

    load_dotenv(BASE_DIR / ".env")
    api_key = os.getenv("TMDB_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("TMDB_API_KEY tidak ditemukan di .env atau environment variable.")

    df = pd.read_csv(INPUT_PATH)
    target_df = df.head(args.limit).copy() if args.limit > 0 else df.copy()

    cache = load_cache(CACHE_PATH)
    pending = [
        (row.show_id, row.type, row.title, row.release_year)
        for row in target_df.itertuples(index=False)
        if row.show_id not in cache
    ]

    print(f"Total target: {len(target_df)} | Sudah di cache: {len(target_df) - len(pending)} | Perlu diambil: {len(pending)}")

    if pending:
        completed = 0
        start = time.time()
        with ThreadPoolExecutor(max_workers=args.workers) as executor:
            futures = [
                executor.submit(fetch_poster_for_row, sid, mtype, title, year, api_key)
                for sid, mtype, title, year in pending
            ]
            for future in as_completed(futures):
                sid, poster_url = future.result()
                if poster_url is not None:
                    cache[sid] = poster_url
                completed += 1
                if completed % 500 == 0 or completed == len(pending):
                    save_cache(CACHE_PATH, cache)
                    elapsed = time.time() - start
                    print(f"Progres: {completed}/{len(pending)} ({elapsed:.1f}s)")

    target_df["poster_url"] = target_df["show_id"].map(lambda sid: cache.get(sid, ""))
    found_count = (target_df["poster_url"] != "").sum()
    target_df.to_csv(OUTPUT_PATH, index=False)
    print(f"Selesai! Poster ditemukan: {found_count}/{len(target_df)} ({found_count / len(target_df) * 100:.1f}%)")
    print(f"Output tersimpan di: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
