# Planning Web Project — CINEINDEX (FP-PSDA)

> **Working Title:** `CINEINDEX` *(Netflix Editorial Catalog & Insights Platform — nama dapat disesuaikan)*  
> **Dataset Utama:** `data/data_clean_posters.csv` — **8.793 entri bersih** (`6.128 Movie`, `2.665 TV Show`), **16 kolom** (`15` kolom bersih + `poster_url` TMDB)  
> **Cakupan Poster:** **8.499 / 8.793 judul (`96,66%`)** memiliki URL poster TMDB valid; **294 judul (`3,34%`)** ditangani dengan *Swiss-Editorial Typographic Fallback Poster*  
> **Target Deployment:** **Vercel** (Static SPA + Edge CDN, zero-backend, gratis, auto-deploy dari GitHub)  
> **Arah Visual:** Mengacu pada [referen1.jpg](./referen1.jpg) dan [referen2.jpg](./referen2.jpg)

---

## 1. Konsep & Tujuan Produk

Aplikasi web ini dirancang sebagai **platform eksplorasi katalog film/serial Netflix & analitik visual bergaya editorial modern** (*production-grade*), lengkap dengan **poster asli untuk 96,66% judul** dari `data/data_clean_posters.csv`.

Sementara itu, **seluruh inti mata kuliah PSDA (algoritma Searching, Sorting, dan Struktur Data)** tetap diimplementasikan **secara manual dari nol (*from scratch*)** di folder terpisah (`src/algorithms/`), teruji melalui *unit test* (`Vitest`), dan **didokumentasikan secara lengkap pada `README.md` repositori GitHub** (penjelasan algoritma, pemetaan fitur, lokasi file, dan tabel kompleksitas Big-O).

Dengan pendekatan ini:
- **Pengguna / reviewer web** mendapatkan pengalaman browsing katalog film & serial yang sinematik, cepat, dan kaya visual (poster asli, autocomplete ber-thumbnail, backdrop detail modal, rak Watchlist).
- **Penilai / dosen PSDA** dapat langsung memeriksa implementasi murni algoritma *searching & sorting*, menjalankan unit test, serta membaca dokumentasi lengkapnya di `README.md` GitHub.
- **Deployment ke Vercel** berjalan instan tanpa server backend, tanpa database eksternal, tanpa TMDB API key di runtime, dan tanpa *cold start*.

---

## 2. Profil Dataset & Pemetaan Seluruh 16 Kolom

Hasil profiling aktual terhadap `data/data_clean_posters.csv` (hasil *merge* `data/data_clean.csv` + `data/posters_cache.csv` oleh `fetch_posters.py`):
- **Total baris:** `8.793` (`6.128 Movie` = `69,7%` | `2.665 TV Show` = `30,3%`)
- **Cakupan `poster_url`:**
  - **Valid TMDB URL:** `8.499` judul (**`96,66%`**) — seluruhnya seragam memakai prefix `https://image.tmdb.org/t/p/w500`
  - **Kosong / tidak ditemukan di TMDB:** `294` judul (**`3,34%`** — `173` Movie, `121` TV Show)
- **Optimasi ukuran payload (Vercel-ready):**
  - `data_clean_posters.csv` mentah: `4,03 MB`
  - Dengan menyimpan hanya **`posterPath`** ringkas (`/xxx.jpg` tanpa mengulang prefix 8.499 kali) dalam format tuple JSON: hemat ~`263 KB` raw → hasil akhir `public/data/shows.json` hanya sekitar **`~1,4 MB` gzip / `~1,1 MB` Brotli** di Vercel Edge CDN!
- **Rentang `release_year`:** `1925` – `2021` (`74` tahun unik)
- **Rentang `date_added`:** `2008-01-01` – `2021-09-25` (`1.714` tanggal unik)
- **Entitas multi-nilai (hasil pemecahan koma `, `):**
  - `listed_in`: `42` genre unik (`6.776` baris multi-genre)
  - `country`: `122` negara unik (`1.314` ko-produksi, `830` bernilai `Unknown`)
  - `director`: `4.993` sutradara unik (`614` multi-sutradara, `2.623` bernilai `Unknown`)
  - `cast`: `36.401` aktor unik (`7.089` multi-aktor, `825` bernilai `Unknown`)
- **Rentang `duration_value`:**
  - `Movie` (`min`): `3` – `312` menit (median `98` menit)
  - `TV Show` (`Season`): `1` – `17` musim (median `1` musim)

### Pemetaan Peran Setiap Kolom

| # | Kolom | Tipe | Peran di UI / Fitur Web | Implementasi Algoritma / Struktur Data di Balik Layar |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `show_id` | String (`s1`–`s8807`) | Badge ID katalog editorial (`S0001`), lookup detail | **Hash Table** $O(1)$ untuk membuka modal detail instan |
| 2 | `show_id_num` | Integer | Urutan bawaan katalog, seed pola poster fallback | **Merge Sort / Quick Sort** numeric key & **Binary Search** $O(\log n)$ |
| 3 | `type` | Categorical | Segmented toggle (`All` / `Movie` / `TV Show`), badge poster | Partisi katalog & konteks satuan durasi |
| 4 | `title` | String (`8.793` unik) | Judul kartu/tabel, *instant autocomplete* ber-thumbnail | **Trie (Prefix Tree)**, **Merge/Quick Sort** (A–Z / Z–A), & **Binary Search** |
| 5 | `director` | Multi-value String | Chip sutradara yang dapat diklik, leaderboard Top Directors | **Inverted Index** (`director -> ID[]`) untuk filter instan |
| 6 | `cast` | Multi-value String | Daftar pemeran di detail drawer, pencarian aktor, filmografi | **Inverted Index** (36.401 aktor) + bobot kemiripan rekomendasi |
| 7 | `country` | Multi-value String | Filter multi-negara, badge asal, chart Top 10 Negara | **Inverted Index** hasil pemecahan `, ` (eksklusi `Unknown` pada ranking) |
| 8 | `date_added` | ISO Date (`YYYY-MM-DD`) | Sortir terbaru masuk katalog, grafik tren 2008–2021 | **Chronological Sort Key** via **Merge Sort** |
| 9 | `release_year` | Integer | Slider rentang tahun (`1925–2021`), preset dekade, histogram | **Binary Search Range Query** ($O(\log n)$) & **Counting/Merge Sort** |
| 10 | `rating` | Categorical (`15` nilai) | Filter multi-chip & grup usia (`Kids`, `Teen`, `Mature`) | **Inverted Index / Bucket Map** untuk filter cepat |
| 11 | `duration` | Formatted String | Label durasi (`90 min`, `2 Seasons`) pada kartu & detail | Display label human-readable |
| 12 | `duration_value` | Integer | Slider durasi terpendek–terpanjang & pengurutan durasi | **Numeric Sort Key** |
| 13 | `duration_unit` | Categorical (`min`/`Season`) | Menyesuaikan satuan slider & memisahkan grafik Movie vs TV Show | **Composite Sort Guard** agar `Season` tidak tercampur dengan `min` |
| 14 | `listed_in` | Multi-value String | Filter multi-genre (`OR`/`AND`), genre pills, Top 10 Genre | **Inverted Index** (set union/intersection) + **Jaccard Similarity** |
| 15 | `description` | Long Text | Sinopsis lengkap dengan *keyword highlight* di Detail Drawer | **KMP (Knuth-Morris-Pratt)** substring search $O(N + M)$ |
| 16 | `poster_url` | TMDB Image URL (`96,66%`) | Poster `2:3` di Card Grid, thumbnail mini di Table & Autocomplete, Hero Showcase, Detail Backdrop, Similar Titles, & Watchlist | Disimpan sebagai `posterPath` ringkas untuk mendukung **multi-resolusi dinamis TMDB CDN (`w92`, `w342`, `w500`, `w780`)** |

---

## 3. Strategi Fitur Poster Film (Improvisasi TMDB Image CDN)

Karena seluruh `8.499` URL poster pada `data/data_clean_posters.csv` sudah di-fetch terlebih dahulu dan mengarah langsung ke **TMDB Public Image CDN** (`https://image.tmdb.org/t/p/w500/...`), aplikasi **tidak memerlukan TMDB API Key saat runtime di Vercel** dan **tidak terkena rate limit API pencarian**.

### A. Multi-Resolusi Dinamis dari `posterPath` (Hemat Bandwidth & Super Tajam)
Pada saat build (`scripts/build-dataset.mjs`), prefix `https://image.tmdb.org/t/p/w500` dipotong sehingga hanya menyimpan path relatif (misal `"/vnfI34kmi3fcdgP7HZjIgGOJHGY.jpg"`). Di frontend, helper `getPosterUrl(path, size)` membentuk URL sesuai kebutuhan tampilan:

| Ukuran TMDB | Dimensi Lebar | Konteks Pemakaian di UI | Estimasi Ukuran File |
| :--- | :---: | :--- | :---: |
| `w92` | 92 px | Thumbnail **Trie Autocomplete Dropdown** & **Compact Table View** | ~3–6 KB |
| `w342` | 342 px | **Catalog Poster Cards**, **Watchlist Wall**, & **Similar Titles** (`1x`) | ~25–40 KB |
| `w500` | 500 px | **Poster Cards (`2x` Retina via `srcSet`)**, **Home Showcase**, & **Detail Drawer Poster** | ~45–80 KB |
| `w780` | 780 px | **Detail Drawer Atmospheric Backdrop** (di-blur + crimson overlay) | ~80–130 KB |

### B. Komponen `<PosterImage />` yang Tangguh (Zero Broken Images & Zero CLS)
1. **Rasio Tetap (`aspect-[2/3]`):** Mencegah pergeseran tata letak (*Cumulative Layout Shift*) saat poster sedang dimuat.
2. **Native Lazy Loading & Async Decoding:** Semua kartu katalog memakai `loading="lazy"` dan `decoding="async"`, sedangkan gambar *above-the-fold* di Hero menggunakan `loading="eager"`.
3. **Dark Shimmer Skeleton:** Placeholder animasi halus berlatar `#121212` dengan border `rgba(223, 37, 49, 0.45)` saat gambar dalam proses unduh.
4. **Swiss-Editorial Typographic Fallback Poster (untuk 294 judul kosong + proteksi `onError`):**
   - Jika `posterPath` kosong (`3,34%` data) atau gambar gagal dimuat karena jaringan/error (`onError`), komponen otomatis merender **poster tipografi generatif bergaya `referen2.jpg`**:
     - Kombinasi blok warna hitam `#000000` & merah `#DF2531` dengan motif geometris deterministik dari `show_id_num`.
     - Menampilkan `show_id`, badge `MOVIE` / `TV SHOW`, `release_year`, dan `title` dalam tipografi display tebal.
   - Hasilnya: **0 broken image**, seluruh 8.793 judul tetap bisa diakses dan terlihat serasi secara visual.
5. **Preconnect & Atribusi TMDB:**
   - Menambahkan `<link rel="preconnect" href="https://image.tmdb.org" crossorigin />` pada `index.html`.
   - Mencantumkan atribusi standar TMDB di Footer & `README.md` (*"Poster artwork sourced via TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB."*).

---

## 4. Arah Desain Visual & Sistem UI

Desain memadukan kedua referensi visual yang ada di workspace + kekayaan visual poster film:

### A. Palet Warna & Tipografi — dari [referen1.jpg](./referen1.jpg)
- **Primary Crimson Red (100%):** `#DF2531` — blok hero & aksen editorial utama, badge aktif, highlight hover poster, seri utama grafik.
- **Crimson Surface 65%:** `rgba(223, 37, 49, 0.65)` — status *hover*, tint lapisan kartu, aksen chart sekunder.
- **Crimson Surface 45%:** `rgba(223, 37, 49, 0.45)` — border halus kartu poster, backdrop overlay Detail Drawer, badge tersier.
- **Pure White:** `#FFFFFF` — teks utama di atas permukaan hitam untuk kontras tajam.
- **Pure Black:** `#000000` (beserta permukaan elevasi `#0B0B0B` / `#141414`) — panggung gelap yang membuat warna poster film makin menonjol, sekaligus teks tegas di atas blok merah `#DF2531`.
- **Tipografi:**
  - **Display / Brand:** `Mokoto` (untuk logo & judul utama sesuai `referen1.jpg`), dipadukan dengan display *condensed bold* (`Anton` / `Oswald`) untuk headline editorial besar ala `referen2.jpg`.
  - **Body / Metadata / Data:** `Open Sans` (sesuai `referen1.jpg`) dengan `tabular-nums` untuk tahun, durasi, ID, dan angka metrik.

### B. Gaya Tata Letak — dari [referen2.jpg](./referen2.jpg)
- **Alternating High-Contrast Editorial Blocks:** Pergantian tegas antara section **Merah `#DF2531`** (teks hitam `#000000`) dan section **Hitam `#000000`** (teks putih `#FFFFFF` + poster film + aksen `#DF2531`).
- **Swiss Grid, Hairline Dividers & Index Numbers:** Garis pembatas tipis yang presisi dan penomoran editorial (`01`, `02`, `03`) pada kartu sorotan dan pembuka section.
- **Signature Controls:** Tombol *pill* kontras tinggi berpanah (`EXPLORE CATALOG →`), navigasi atas minimalis (`CINEINDEX` di kiri; `HOME`, `CATALOG`, `INSIGHTS`, `WATCHLIST` di kanan).

---

## 5. Arsitektur Halaman & Fitur Web (Terintegrasi Poster)

```mermaid
flowchart TD
    NAV["Top Navigation Bar (CINEINDEX)"] --> P1["01 // Home (Editorial Poster Showcase)"]
    NAV --> P2["02 // Catalog Explorer (Poster Grid & Table)"]
    NAV --> P3["03 // Insights (Visual Analytics)"]
    NAV --> P4["04 // Watchlist (Poster Wall)"]

    P1 -->|"Hero Quick Search (Trie + w92 Thumbnail)"| P2
    P1 -->|"Featured Poster Strip / Curated 01-03"| P2

    P2 --> F1["Smart Search + Thumbnail Autocomplete"]
    P2 --> F2["Multi-Facet Filters (Type, Genre, Country, Year, Rating, Duration)"]
    P2 --> F3["Sort Controls (ID, Title, Year, Date Added, Duration)"]
    P2 --> F4["2:3 Poster Card Grid / Thumbnail Table + Pagination"]
    F4 --> M1["Cinematic Detail Drawer (Backdrop + Poster + 15 Kolom + Similar Posters)"]
    M1 -->|"Klik Director / Cast / Country / Genre"| P2
    M1 -->|"Save Bookmark"| P4

    P3 --> A1["Trend, Release Year, Rating & Duration Charts"]
    P3 --> A2["Top Countries, Genres, Directors & Cast"]
    A2 -->|"Klik Bar / Nama"| P2
```

### 01 — Home / Editorial Poster Showcase (`/`)
- **Hero Section (Merah `#DF2531` + Teks Hitam `#000000`):**
  - Sisi kiri: Headline editorial besar (`DISCOVER DIFFERENT.`), subcopy arsip **8.793** film & serial Netflix (`1925–2021`), **Hero Quick Search Bar** (Trie autocomplete lengkap dengan **thumbnail poster `w92`**!), dan pill CTA (`EXPLORE CATALOG →`, `VIEW INSIGHTS →`).
  - Sisi kanan: **Editorial Poster Mosaic / Stacked Frames** menampilkan poster pilihan asli (dipilih dari judul yang pasti punya poster valid di `summary.json`) dalam bingkai hitam tajam ala `referen2.jpg`.
- **Curated Showcase Strip (Hitam `#000000`, layout `01 / 02 / 03` ala `referen2.jpg`):**
  - `01 — LATEST RELEASES` (cuplikan poster rilis `2020–2021`)
  - `02 — GLOBAL CINEMA` (cuplikan poster lintas `122 negara`: US, India, Korea Selatan, Jepang, Spanyol, UK, Indonesia)
  - `03 — TIMELESS CLASSICS` (cuplikan poster film klasik `<1995`)
- **Freshly Added Poster Rail (Hitam `#000000`):**
  - Strip horizontal interaktif berisi 10–12 poster terbaru berdasarkan `date_added` yang langsung bisa diklik untuk membuka Detail Drawer.
- **Quick Genre Jump Block (Merah `#DF2531`):**
  - Pill genre populer + ringkasan angka katalog; klik langsung membawa ke `/catalog` terfilter.

### 02 — Interactive Catalog Explorer (`/catalog`)
- **Smart Search Bar + Thumbnail Autocomplete:**
  - Dropdown autocomplete berbasis **Trie** menampilkan **poster mini `w92`**, `title`, `release_year`, dan `type`.
  - Pemilih cakupan pencarian bersih: `All`, `Title`, `Director`, `Cast`, `Description`, `Show ID`.
- **Multi-Facet Filter Panel (Sidebar desktop / Drawer mobile):**
  - `Type` (`All` / `Movie` / `TV Show`), `Genre (listed_in)` (42 genre, mode `OR`/`AND`), `Country` (122 negara), `Release Year` (range slider `1925–2021` + preset dekade), `Rating` (15 rating + grup `Kids`/`Teen`/`Mature`), `Duration` (slider dinamis menit vs season), serta tombol `Reset All`.
- **Clean Sort & View Bar:**
  - Pengurutan (`Default ID`, `Title A–Z / Z–A`, `Release Year`, `Date Added`, `Duration` dengan *composite unit guard* `min` vs `Season`) dieksekusi manual oleh **Merge Sort / Quick Sort / Counting Sort**.
  - Toggle tampilan:
    - **Editorial Poster Grid (Default):** Kartu poster rasio `2:3` (`w342` + `w500` retina), border hitam/merah tajam, hover overlay menampilkan tombol quick-bookmark & sinopsis singkat, footer kartu menampilkan `title`, `release_year`, `duration`, `rating`, dan 1–2 genre pills.
    - **Compact Data Table:** Tabel terstruktur lengkap dengan **thumbnail poster mini (`w92`)** di sisi kiri judul agar mudah dipindai.
  - **Pagination** (`24` / `48` item per halaman).
- **Cinematic Title Detail Drawer / Modal:**
  - **Atmospheric Header:** Backdrop poster `w780` ter-blur lembut dengan gradient `#000000` + crimson tint `rgba(223,37,49,0.45)`, menonjolkan **poster tajam `2:3` (`w500`)** di kiri dan identitas utama di kanan (`show_id`, `type`, `title`, `rating`, `release_year`, `duration`, `date_added`).
  - **Seluruh Metadata Lengkap:** `country`, `director`, `cast`, `listed_in`, dan `description` lengkap (dengan *keyword highlight* KMP jika dibuka dari pencarian sinopsis).
  - **Clickable Cross-Navigation:** Klik nama `director`, `cast`, `country`, atau `listed_in` langsung memfilter katalog.
  - **Similar Titles ("You Might Also Like"):** 6 kartu mini **ber-poster asli `w342`** yang dihitung dengan **Jaccard Similarity + Min-Heap Top-K**.
  - Tombol `Save to Watchlist`.

### 03 — Insights / Catalog Analytics (`/insights`)
- **KPI Strip:** Total Titles (`8.793`), Movies vs TV Shows (`69.7%` / `30.3%`), Rentang Tahun (`1925–2021`), Median Durasi Film (`98 min`), Total Genre (`42`), Total Negara (`122`), Total Kreator (`4.993` sutradara & `36.401` aktor).
- **Visualisasi Interaktif (palet `#DF2531`, `#FFFFFF`, `#000000`):**
  1. **Catalog Growth (`date_added`):** Area/Line chart tren penambahan Movie vs TV Show (`2008–2021`).
  2. **Release Year Distribution (`release_year`):** Histogram per tahun/dekade.
  3. **Top 10 Countries (`country`)** & **Top 10 Genres (`listed_in`)**: Horizontal bar chart interaktif (klik bar → langsung menuju `/catalog` terfilter).
  4. **Rating Distribution (`rating`)** & **Duration Distribution (`duration_value` + `duration_unit`)**: Grafik terpisah untuk durasi Movie (menit) dan jumlah musim TV Show (season).
  5. **Top 10 Directors & Top 10 Cast Leaderboard:** Eksklusi `Unknown`; klik nama untuk melihat seluruh filmografinya di Catalog.

### 04 — Watchlist (`/watchlist`)
- Tampil layaknya **Editorial Poster Wall** koleksi pribadi (disimpan di `localStorage` tanpa perlu login/database).
- Mendukung sorting cepat, filter Movie/TV Show, hapus item, serta ekspor koleksi ke `.json` / `.csv`.

---

## 6. Implementasi Algoritma Searching & Sorting (Didokumentasikan di `README.md`)

Seluruh algoritma inti ditulis **secara manual di `src/algorithms/` tanpa `Array.prototype.sort()`**, diuji dengan **Vitest**, dan didokumentasikan lengkap di `README.md` GitHub:

| Modul File | Algoritma / Struktur Data | Kompleksitas | Dipakai Pada Fitur Web |
| :--- | :--- | :---: | :--- |
| `src/algorithms/sorting.ts` | **Merge Sort** *(stabil)* | $O(n \log n)$ time, $O(n)$ space | Pengurutan katalog utama (`title`, `date_added`, `release_year`, `duration_value` + `duration_unit`) |
| `src/algorithms/sorting.ts` | **Quick Sort** *(Median-of-Three Pivot)* | $O(n \log n)$ avg, $O(\log n)$ space | Pengurutan cepat kolom numerik & Watchlist |
| `src/algorithms/sorting.ts` | **Counting Sort** | $O(n + k)$ time & space | Pengurutan integer rentang terbatas (`release_year` `1925–2021`) |
| `src/algorithms/searching.ts` | **Binary Search** *(Exact & Lower/Upper Bound)* | $O(\log n)$ | Pencarian exact `show_id_num` / `title` & filter rentang `release_year` |
| `src/algorithms/searching.ts` | **KMP (Knuth-Morris-Pratt)** | $O(N + M)$ | Pencarian kata kunci pada 8.793 teks `description` + posisi indeks untuk *highlight* |
| `src/algorithms/searching.ts` | **Linear Search** | $O(n)$ | Fallback pencarian multi-kolom bebas pada subset hasil filter |
| `src/algorithms/structures.ts` | **Trie (Prefix Tree)** | $O(L + k)$ | *Real-time autocomplete* judul (`title`) dengan thumbnail poster |
| `src/algorithms/structures.ts` | **Hash Table** | $O(1)$ avg | Lookup instan detail & poster berdasarkan `show_id` |
| `src/algorithms/structures.ts` | **Inverted Index** | $O(1)$ / token | Multi-facet filtering (`listed_in`, `country`, `director`, `cast`, `rating`, `type`) via set union & intersection |
| `src/algorithms/similarity.ts` | **Jaccard Similarity + Min-Heap Top-K** | $O(n \log K)$ | Rekomendasi 6 *Similar Titles* ber-poster pada Detail Drawer |

---

## 7. Tech Stack & Struktur Direktori (Vercel-Ready)

**Stack Terbaik untuk Vercel:** **React + TypeScript + Vite + Tailwind CSS + Recharts + React Router + Lucide + Vitest** (Static SPA, Zero-Backend).

- **Sumber Data Build (`scripts/build-dataset.mjs`):** Membaca `data/data_clean_posters.csv` (dengan fallback otomatis join `data/data_clean.csv` + `data/posters_cache.csv`), mengekstrak `posterPath` ringkas, lalu otomatis menghasilkan `public/data/shows.json` dan `public/data/summary.json` (termasuk daftar *featured shows* yang dipastikan ber-poster valid) pada tahap `prebuild` saat Vercel melakukan `npm run build`.
- **Folder `notebook/` dibiarkan utuh / tidak disentuh** sesuai arahan.

```text
FP-PSDA/
├── data/
│   ├── netflix_titles.csv          # (existing) dataset mentah
│   ├── data_clean.csv              # (existing) dataset bersih 15 kolom
│   ├── posters_cache.csv           # (existing) cache mapping show_id -> poster_url
│   └── data_clean_posters.csv      # (existing) dataset utama 16 kolom + TMDB poster_url
├── notebook/                       # (existing — diabaikan sementara)
├── cleaning.py                     # (existing) skrip cleaning Python
├── fetch_posters.py                # (existing) skrip fetch poster TMDB
├── scripts/
│   └── build-dataset.mjs           # konversi otomatis data_clean_posters.csv -> public/data/*.json
├── public/
│   └── data/
│       ├── shows.json              # dataset tuple ringkas (15 kolom + posterPath, generated)
│       └── summary.json            # precomputed KPI, filter options, chart data, & featured posters (generated)
├── src/
│   ├── algorithms/                 # sorting.ts, searching.ts, structures.ts, similarity.ts
│   ├── engine/                     # catalogEngine.ts
│   ├── utils/                      # poster.ts (helper TMDB multi-size w92/w342/w500/w780)
│   ├── types/                      # show.ts
│   ├── context/                    # CatalogContext.tsx, WatchlistContext.tsx
│   ├── components/
│   │   ├── common/                 # PosterImage.tsx (lazy + skeleton + Swiss Typographic Fallback)
│   │   ├── layout/                 # Navbar.tsx, Footer.tsx (termasuk atribusi TMDB)
│   │   ├── catalog/                # SearchBar.tsx, FilterPanel.tsx, SortBar.tsx, ShowCard.tsx, ShowTable.tsx, DetailDrawer.tsx, Pagination.tsx
│   │   └── insights/               # KpiStrip.tsx, GrowthChart.tsx, DistributionCharts.tsx, Leaderboards.tsx
│   ├── pages/                      # HomePage.tsx, CatalogPage.tsx, InsightsPage.tsx, WatchlistPage.tsx
│   ├── tests/                      # algorithms.test.ts (Vitest)
│   ├── styles/                     # index.css (tokens #DF2531, Mokoto, Open Sans)
│   ├── App.tsx
│   └── main.tsx
├── index.html                      # preconnect image.tmdb.org + Google Fonts
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── vite.config.ts
├── vercel.json                     # SPA rewrite + cache headers untuk /data/*.json
├── planning.md
└── README.md                       # dokumentasi fitur, algoritma PSDA (Big-O), atribusi TMDB, & deploy Vercel
```

---

## 8. Roadmap Implementasi

### Phase 1 — Setup Proyek & Pipeline Data Poster Otomatis
- [ ] Inisialisasi **Vite + React + TypeScript + Tailwind CSS + Vitest + React Router + Recharts + Lucide**.
- [ ] Membuat `scripts/build-dataset.mjs` yang mem-parsing `data/data_clean_posters.csv` → `public/data/shows.json` (menyimpan `posterPath` ringkas) & `public/data/summary.json` (statistik, opsi filter, serta kurasi judul *featured* ber-poster).
- [ ] Membuat `vercel.json` dan helper `src/utils/poster.ts` (`w92`, `w342`, `w500`, `w780`).

### Phase 2 — Inti Algoritma Searching, Sorting, & Struktur Data (`src/algorithms/`)
- [ ] Implementasi manual `sorting.ts` (**Merge Sort**, **Quick Sort Median-of-3**, **Counting Sort** + *composite duration guard*).
- [ ] Implementasi manual `searching.ts` (**Binary Search**, **KMP + match spans**, **Linear Search**).
- [ ] Implementasi manual `structures.ts` (**Trie**, **HashTable**, **InvertedIndex**, **MinHeap**) & `similarity.ts` (**Jaccard Top-K**).
- [ ] Verifikasi seluruh algoritma dengan **Vitest** (`npm test`) pada data asli `data_clean_posters.csv`.

### Phase 3 — Design System, `<PosterImage />`, & Home Editorial Showcase
- [ ] Setup design tokens `referen1.jpg` (`#DF2531`, 65%, 45%, `#FFFFFF`, `#000000`, `Mokoto` + display condensed + `Open Sans`).
- [ ] Membangun `<PosterImage />` (`aspect-[2/3]`, `loading="lazy"`, `srcSet`, dark shimmer skeleton, dan **Swiss-Editorial Typographic Fallback Poster** untuk 294 judul kosong / `onError`).
- [ ] Membangun `Navbar`, `Footer`, dan `HomePage` terinspirasi `referen2.jpg` (Hero Poster Mosaic, Trie Autocomplete ber-thumbnail, Curated `01/02/03`, & Freshly Added Poster Rail).

### Phase 4 — Catalog Explorer, Insights Dashboard, & Watchlist
- [ ] Membangun `CatalogPage`: Search Bar + thumbnail autocomplete, Multi-Facet Filter Sidebar/Drawer, Sort Bar, **Editorial Poster Grid (`2:3`)** & **Thumbnail Data Table**, Pagination, serta **Cinematic Detail Drawer** (backdrop blur + poster + 15 kolom + keyword highlight + clickable chips + Similar Posters).
- [ ] Membangun `InsightsPage` (KPI Strip, seluruh grafik distribusi/tren, dan leaderboard interaktif).
- [ ] Membangun `WatchlistPage` bergaya **Poster Wall** dengan `localStorage` & ekspor JSON/CSV.

### Phase 5 — QA, Production Build, & Dokumentasi `README.md`
- [ ] Verifikasi `npm test` & `npm run build` tanpa error, serta cek tampilan desktop/mobile, loading poster, dan fallback poster di browser lokal.
- [ ] Memperbarui **`README.md`** secara lengkap (fitur, arsitektur algoritma Searching & Sorting + tabel Big-O, sumber data & atribusi TMDB, serta panduan deploy Vercel).
