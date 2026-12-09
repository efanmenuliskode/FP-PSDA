# CINEINDEX — Netflix Editorial Catalog & Insights (FP-PSDA)

Platform web eksplorasi katalog & analitik visual untuk **8.793 film dan serial Netflix (1925–2021)** yang dibangun untuk **Final Project Pemrograman Struktur Data dan Algoritma (FP-PSDA)**.

Seluruh fitur pencarian (*searching*), pengurutan (*sorting*), pengindeksan multi-filter, dan rekomendasi judul serupa ditenagai oleh **implementasi manual struktur data & algoritma dari nol (*from scratch*)** di folder [`src/algorithms/`](./src/algorithms/), tanpa mengandalkan `Array.prototype.sort()` bawaan JavaScript, serta siap di-deploy statis 1-klik ke **Vercel**.

---

## Fitur Utama

- **01 // Editorial Home (`/`):** Tampilan kontras tinggi merah-hitam (`#DF2531` / `#000000` / `#FFFFFF`), Hero Poster Mosaic & koleksi kurasi `01 / 02 / 03` yang teracak otomatis di setiap refresh/kunjungan (*Fisher-Yates Partial Shuffle*), *Quick Search* dengan **Trie Autocomplete** ber-thumbnail poster (`w92`), strip *Freshly Added*, dan pintasan genre cepat.
- **02 // Interactive Catalog Explorer (`/catalog`):**
  - Pencarian lintas cakupan (`All Fields` dengan prioritas relevansi **Title-first**, `Title`, `Director`, `Cast`, `Synopsis`, `Show ID`) dengan *live autocomplete*.
  - Filter multi-faset: `Format` (`Movie`/`TV Show`), `Release Year` (`1925–2021` + preset dekade), `Duration` adaptif (`min` vs `Season`), `42 Genres` (mode `ANY / OR` dan `ALL / AND`), `15 Age Ratings` (+ grup `Kids`/`Teen`/`Mature`), dan `122 Countries`.
  - Pengurutan (`Catalog ID`, `Title`, `Release Year`, `Date Added`, `Duration` dengan *composite unit guard* agar menit dan musim tidak tercampur).
  - Toggle tampilan **Editorial 2:3 Poster Card Grid** & **Compact Thumbnail Table**, lengkap dengan pagination.
  - **Cinematic Landscape Title Modal:** Modal terpusat bergaya landscape dengan *blurred backdrop*, seluruh 15 kolom metadata + poster, *keyword highlighting* pada sinopsis, chip interaktif (`director`, `cast`, `country`, `genre`), serta **6 Similar Titles** (*You Might Also Like*).
- **03 // Catalog Insights (`/insights`):** Dashboard analitik interaktif (tren `date_added` 2008–2021, distribusi `release_year`, Top 10 Negara, Top 10 Genre, distribusi rating usia, durasi Movie vs Season TV Show, serta leaderboard Top 10 Directors & Cast yang dapat diklik langsung ke katalog terfilter).
- **04 // Watchlist (`/watchlist`):** Rak poster pribadi (*Poster Wall*) tersimpan di `localStorage`, dilengkapi filter, sorting cepat, serta ekspor ke `.json` dan `.csv`.
- **Integrasi Poster TMDB + Swiss Typographic Fallback:** Menampilkan poster asli dari TMDB Image CDN (`w92` / `w342` / `w500` / `w780`) untuk **8.499 / 8.793 judul (`96,66%`)**, dan secara otomatis merender *Swiss-Editorial Typographic Fallback Poster* untuk 294 judul sisanya atau saat terjadi *network error* (*zero broken images*).

---

## Implementasi Algoritma Searching, Sorting, & Struktur Data (PSDA)

Seluruh logika algoritma berada di [`src/algorithms/`](./src/algorithms/) dan diorkestrasi oleh [`src/engine/catalogEngine.ts`](./src/engine/catalogEngine.ts).

### 1. Algoritma Sorting ([`src/algorithms/sorting.ts`](./src/algorithms/sorting.ts))

| Algoritma | Best | Average | Worst | Space | Stabil | Penggunaan pada Aplikasi |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Merge Sort** *(top-down, pre-allocated buffer)* | $O(n \log n)$ | $O(n \log n)$ | $O(n \log n)$ | $O(n)$ | Ya | Pengurutan utama katalog (`title`, `date_added`, `duration_value` dengan *composite guard* `duration_unit`) |
| **Quick Sort** *(3-Way Dutch National Flag + Median-of-Three + tail-recursion elimination)* | $O(n)$ *(all equal)* / $O(n \log n)$ | $O(n \log n)$ | $O(n^2)$ | $O(\log n)$ | Tidak | Pengurutan cepat pada halaman Watchlist & koleksi sub-katalog |
| **Counting Sort** *(non-comparison integer sort)* | $O(n + k)$ | $O(n + k)$ | $O(n + k)$ | $O(n + k)$ | Ya | Pengurutan bilangan bulat berbatas (`release_year` `1925–2021` & `show_id_num` `1–8807`) |

### 2. Algoritma Searching ([`src/algorithms/searching.ts`](./src/algorithms/searching.ts))

| Algoritma | Time Complexity | Space | Penggunaan pada Aplikasi |
| :--- | :---: | :---: | :--- |
| **Binary Search (Exact)** | $O(\log n)$ | $O(1)$ | Pencarian exact berdasarkan `show_id_num` dan `title` pada array terurut |
| **Binary Search Range (`lowerBound` + `upperBound`)** | $O(\log n + m)$ | $O(m)$ | Penyaringan rentang `release_year` (`yearMin` s.d. `yearMax`) |
| **KMP (Knuth-Morris-Pratt)** *(LPS failure table)* | $O(N + M)$ | $O(M)$ | Pencarian kata kunci pada 8.793 teks `description` dan ekstraksi posisi indeks (*span*) untuk *highlighting* di Detail Drawer |
| **Linear Search** | $O(n)$ | $O(m)$ | Pemindaian lanjutan pada subset hasil filter (misal rentang durasi & fallback multi-kolom) |

### 3. Struktur Data, Sampling, & Rekomendasi ([`src/algorithms/structures.ts`](./src/algorithms/structures.ts), [`src/algorithms/similarity.ts`](./src/algorithms/similarity.ts), & [`src/algorithms/sampling.ts`](./src/algorithms/sampling.ts))

| Struktur Data / Algoritma | Kompleksitas | Penggunaan pada Aplikasi |
| :--- | :---: | :--- |
| **Hash Table** *(Separate Chaining + FNV-1a 32-bit + dynamic resize)* | $O(1)$ avg | Lookup instan detail judul berdasarkan `show_id` |
| **Trie (Prefix Tree)** *(primary title + word-token BFS)* | $O(L + k)$ | *Real-time autocomplete* judul (`title`) pada Hero & Catalog Search Bar |
| **Inverted Index** *(sorted posting lists + two-pointer Union/Intersection)* | $O(1)$/term, $O(\|A\|+\|B\|)$ set op | Multi-facet filtering (`listed_in` mode `OR`/`AND`, `country`, `director`, `cast`, `rating`, `type`) |
| **Binary Min-Heap + Weighted Jaccard Similarity** | $O(n \log K)$ | Ekstraksi Top-6 *Similar Titles* berdasarkan kemiripan genre, cast, sutradara, negara, tipe, dan kedekatan tahun |
| **Fisher-Yates (Knuth) Partial Shuffle** *(sparse swap table)* | $O(k)$ / $O(n + k)$ | Sampling acak tanpa duplikat & anti-pengulangan antar-refresh untuk Hero Mosaic dan Curated Archive di Home Page |

---

## Dataset & Pipeline Data

| File | Deskripsi |
| :--- | :--- |
| [`data/netflix_titles.csv`](./data/netflix_titles.csv) | Dataset mentah Kaggle (8.807 baris, 12 kolom) |
| [`cleaning.py`](./cleaning.py) | Pembersihan data (perbaikan pergeseran kolom `duration`/`rating`, normalisasi ISO `date_added`, ekstraksi `duration_value`, `duration_unit`, `show_id_num`, deduplikasi -> 8.793 baris, 15 kolom, 0 null) |
| [`fetch_posters.py`](./fetch_posters.py) | Pengambilan URL poster TMDB paralel -> menghasilkan [`data/posters_cache.csv`](./data/posters_cache.csv) & [`data/data_clean_posters.csv`](./data/data_clean_posters.csv) (16 kolom, 8.499 poster valid / 96,66%) |
| [`scripts/build-dataset.mjs`](./scripts/build-dataset.mjs) | Skrip Node.js otomatis (berjalan saat `predev` & `prebuild`) yang mengubah `data/data_clean_posters.csv` menjadi `public/data/shows.json` (format tuple + `posterPath` ringkas) dan `public/data/summary.json` (~18 KB untuk muat instan Home & Insights) |

---

## Tech Stack

- **Frontend:** React 18, TypeScript 5, Vite 5, Tailwind CSS 3, React Router 6
- **Visualisasi & Ikon:** Recharts, Lucide React
- **Pengujian Algoritma:** Vitest
- **Hosting / Deployment:** Vercel (Static SPA + Edge CDN via [`vercel.json`](./vercel.json))

---

## Menjalankan di Lokal

Pastikan **Node.js 18+** terpasang:

```bash
# 1. Install dependencies
npm install

# 2. Jalankan server development (otomatis generate public/data/*.json dari CSV)
npm run dev

# 3. Jalankan seluruh unit test algoritma Searching, Sorting, & Struktur Data
npm test

# 4. Build produksi
npm run build
```

---

## Deploy ke Vercel

Repositori ini sudah dikonfigurasi *zero-config* untuk **Vercel**:
1. Buka [vercel.com/new](https://vercel.com/new) dan import repository GitHub **`fhhmiii/FP-PSDA`**.
2. Framework preset otomatis terdeteksi sebagai **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
3. Klik **Deploy** — skrip `prebuild` otomatis mengonversi `data/data_clean_posters.csv` menjadi JSON teroptimasi, dan [`vercel.json`](./vercel.json) menangani SPA routing serta *cache headers* CDN.

---

## Atribusi

- Dataset dasar: *Netflix Movies and TV Shows* (Kaggle).
- Poster film & serial bersumber dari **TMDB (The Movie Database)**. *This product uses the TMDB API but is not endorsed or certified by TMDB.*
