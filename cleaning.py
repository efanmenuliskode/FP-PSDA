from pathlib import Path
import numpy as np
import pandas as pd

# Path input dan output sesuai struktur folder FP-PSDA
INPUT_PATH = Path("data/netflix_titles.csv")
OUTPUT_PATH = Path("data/data_clean.csv")


def clean_netflix_data(input_path: Path, output_path: Path) -> pd.DataFrame:
    df = pd.read_csv(input_path)
    awal_baris = len(df)

    # 1. Perbaiki 3 baris yang nilai durasinya salah masuk ke kolom 'rating'
    mask_shifted = df["duration"].isnull() & df["rating"].str.contains("min", na=False)
    df.loc[mask_shifted, "duration"] = df.loc[mask_shifted, "rating"]
    df.loc[mask_shifted, "rating"] = np.nan

    # 2. Hapus spasi/karakter kosong berlebih di awal & akhir semua kolom teks
    text_cols = df.select_dtypes(include="object").columns
    for col in text_cols:
        df[col] = df[col].str.strip()

    # 3. Rapikan koma berlebih pada kolom 'country' (contoh: ", South Korea" -> "South Korea")
    df["country"] = (
        df["country"].str.strip(", ").str.replace(r"\s*,\s*", ", ", regex=True)
    )

    # 4. Tangani missing values pada kolom teks
    df["director"] = df["director"].fillna("Unknown")
    df["cast"] = df["cast"].fillna("Unknown")
    df["country"] = df["country"].fillna("Unknown")
    df["rating"] = df["rating"].fillna("Not Rated")

    # 5. Konversi 'date_added' ke format ISO (YYYY-MM-DD) agar akurat saat di-sort
    #    Hapus 10 baris (0,11%) yang tidak memiliki tanggal agar tidak mengganggu sorting
    df["date_added"] = pd.to_datetime(
        df["date_added"], format="%B %d, %Y", errors="coerce"
    )
    df = df.dropna(subset=["date_added"]).copy()
    df["date_added"] = df["date_added"].dt.strftime("%Y-%m-%d")

    # 6. Pisahkan angka & satuan 'duration' agar bisa di-sort secara numerik
    dur_extracted = df["duration"].str.extract(r"^(\d+)\s+(.*)$")
    df["duration_value"] = dur_extracted[0].astype(int)
    df["duration_unit"] = dur_extracted[1].replace({"Seasons": "Season"})

    # 7. Ekstrak angka dari 'show_id' agar urutan s1, s2, ..., s10 benar secara numerik
    df["show_id_num"] = df["show_id"].str.replace("s", "", regex=False).astype(int)

    # 8. Hapus duplikat tersembunyi (judul beda huruf besar/kecil pada tipe & tahun rilis yang sama)
    df["_dup_title"] = df["title"].str.lower()
    df = df.drop_duplicates(subset=["_dup_title", "type", "release_year"], keep="first")
    df = df.drop(columns=["_dup_title"])

    # 9. Urutkan berdasarkan ID numerik dan simpan hasil ke data/data_clean.csv
    df = df.sort_values("show_id_num").reset_index(drop=True)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)

    print(f"Cleaning selesai: {awal_baris} baris -> {len(df)} baris ({df.shape[1]} kolom)")
    print(f"Total missing values tersisa: {df.isnull().sum().sum()}")
    print(f"File tersimpan di: {output_path}")
    return df


if __name__ == "__main__":
    clean_netflix_data(INPUT_PATH, OUTPUT_PATH)