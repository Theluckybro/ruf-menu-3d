# Arah desain — Menu 3D RUF Coffee & Eatery

Pengguna: pengunjung yang baru duduk dan memindai QR di meja, memegang HP satu tangan (potret 375–430 px).
Tugas utama layar: memperlihatkan menu di atas meja yang sama dengan yang ada di depan mereka, lalu
menjawab "ini isinya apa, harganya berapa" tanpa perlu bertanya ke barista.

## Sumber identitas (dari foto 24 Nov)

- **Menu cetak (foto 16)**: panel bergantian navy dan krem, judul kategori huruf kondens sangat tinggi
  di kaki panel ("COFFEE / NON-COFFEE / FOOD / SNACKS"). Ini ciri paling khas RUF dan jadi elemen berani di aplikasi.
- **Logo R·U·F (foto 03, 04, 28)**: huruf geometris tipis-tebal, titik bulat di antara huruf, "COFFEE & EATERY" kecil.
- **Interior (09, 11, 13, 19)**: dinding putih dengan lis/bangku biru, kayu pinus terang, cangkir keramik toska.

## Palet

| Nama | Hex | Dipakai |
|---|---|---|
| Navy menu | `#1f2d4f` | Latar splash, bar kategori, teks utama di kartu |
| Krem kertas | `#efe6d6` | Kartu info, teks di atas navy |
| Biru lis | `#5b7bb5` | Fokus keyboard, tab aktif (garis), aksen kecil |
| Toska cangkir | `#7fc6c9` | Tanda ★ rekomendasi, pilihan aktif Hot/Ice |
| Pinus | `#d9a86a` | Hanya di 3D (meja); tidak dipakai di UI |
| Dinding | `#f4f5f2` | Latar scene / kabut (putih dinding cafe, bukan krem) |

Kontras: navy di atas krem ≈ 11:1, krem di atas navy sama; toska hanya untuk ikon/garis, tidak untuk teks kecil.

## Huruf

- **Big Shoulders Display** (700–800, kondens tinggi): nama kategori di bar bawah dan harga di kartu.
  Meniru judul kaki panel menu cetak; dipakai besar, huruf kapital karena memang begitu di menu aslinya.
- **Jost** (400/500/600, geometris ala Futura): semua teks lain. Bentuk bulatnya selaras dengan R·U·F.
- Keduanya di-bundle lewat `@fontsource` (tanpa request ke Google Fonts, aman untuk 4G dan privasi).
- Skala: 13 / 15 / 18 / 24 / 40 px. Body 15 px, line-height 1.45. Komposisi maks ~45 karakter per baris.

## Tata letak (potret)

```
┌─────────────────────────┐
│ R·U·F            (?)    │  header tipis transparan di atas scene
│                         │
│      scene 3D meja      │  kanvas penuh layar
│    ○   ▯   ▯   ◡        │  4–5 menu di atas meja
│                         │
├─────────────────────────┤
│▌SGNTR COFFEE MATCHA ... │  bar navy, judul kondens besar, geser horizontal
└─────────────────────────┘

Setelah tap menu:
┌─────────────────────────┐
│        model dekat      │  kamera mendekat, menu berputar
├─────────────────────────┤
│ Ichigo Matcha    ★      │  kartu krem dari bawah (bottom sheet)
│ matcha, susu, krim ...  │  rata kiri
│ [Ice][Hot]  [+ Oat]     │
│ RP35.000          [×]   │  harga besar kondens
└─────────────────────────┘
```

Rata kiri di kartu. Bar kategori menempel di bawah supaya terjangkau jempol.

## Prinsip

1. **Satu hal berani**: bar kategori dengan huruf kondens raksasa seperti kaki menu cetak; sisanya tenang.
2. **Scene adalah hero**: tidak ada judul besar di atas scene; logo kecil saja.
3. **Bahan nyata**: kayu pinus dari foto, kaca, keramik toska; UI tidak memakai gradien atau bayangan dekoratif.
4. **Gerak hanya sebagai jawaban**: transisi kategori, kamera fokus, kartu naik. Satu momen otomatis saja (splash logo).
   `prefers-reduced-motion` → transisi dipersingkat, putaran otomatis dimatikan.
5. **Bahasa**: Indonesia, kalimat biasa ("Tutup", "Pilih es atau panas"). Nama menu tetap seperti di menu cetak.

## Tinjauan terhadap default

- Sempat terpikir kartu krem + serif — itu pola generik; diganti sans geometris + kondens yang memang dari menu RUF.
- Label kecil berhuruf kapital di atas tiap bagian kartu dibuang; struktur cukup dari ukuran huruf.
- Kartu tidak memakai bayangan abu standar; dipisah dari scene oleh warna krem pekat dan sudut atas membulat saja.
