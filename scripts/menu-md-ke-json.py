"""Ubah FP/MENU.md menjadi FP/app/src/data/menu.json.

Jalankan dari folder aplikasi:  python scripts/menu-md-ke-json.py [path/ke/MENU.md]
(tanpa argumen: mencari MENU.md satu folder di atas aplikasi, seperti di repo kuliah FP/)

- Semua baris tabel menu di MENU.md ikut masuk (sumber data tetap MENU.md).
- Menu yang punya model 3D diberi data tambahan dari MODEL_3D di bawah
  (jenis model, warna lapisan, pilihan Hot/Ice/oat, komposisi bahasa Indonesia).
- Harga bertanda "?" disimpan dengan "hargaPasti": false; yang tidak terbaca jadi null.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MENU_MD = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "MENU.md"
OUT = ROOT / "src" / "data" / "menu.json"

# Judul bagian di MENU.md -> tab kategori di aplikasi
BAGIAN_KE_KATEGORI = {
    "SGNTR": "signature",
    "Coffee": "coffee",
    "Matcha": "matcha",
    "Chocolate": "non-coffee",
    "RFRSHMNT": "non-coffee",
    "Today Special": "non-coffee",
    "WSTRN": "food",
    "Asians": "food",
    "Rice Bowl": "food",
    "Snacks": "snack",
    "Toast": "snack",
    "Dessert": "snack",
    "Pastry": "snack",
}

KATEGORI = [
    {"id": "signature", "label": "Signature"},
    {"id": "coffee", "label": "Coffee"},
    {"id": "matcha", "label": "Matcha"},
    {"id": "non-coffee", "label": "Non-coffee"},
    {"id": "food", "label": "Food"},
    {"id": "snack", "label": "Snack"},
]

# Warna dasar cairan/bahan (sRGB). Dipakai berulang supaya konsisten antar menu.
W = {
    "susu": "#f3ede2",
    "espresso": "#3a1f12",
    "kopi-hitam": "#2a140a",
    "latte": "#b98a5e",
    "aren": "#8a5a2b",
    "krim-garam": "#f6f1e6",
    "jeruk": "#f08a1c",
    "matcha": "#7fa046",
    "matcha-susu": "#a9c07a",
    "stroberi": "#ef8fa6",
    "coklat": "#5a3020",
    "coklat-susu": "#8a5a3c",
    "telang": "#6a5fb8",
    "telang-jeruk": "#3f1a3b",
    "leci": "#e9d9e8",
    "apel": "#c9dc7a",
    "teh-hitam": "#a4562a",
    "krim-kelapa": "#f3efe6",
}

# Lapisan dari bawah ke atas; "t" = proporsi tinggi cairan (jumlah boleh < 1, sisanya kosong).
MODEL_3D = {
    "Dirty Latte": dict(
        model={"jenis": "gelas", "gelasBeku": True, "es": False,
               "lapisan": [{"nama": "susu", "warna": W["susu"], "t": 0.62},
                           {"nama": "espresso", "warna": W["espresso"], "t": 0.16}]},
        pilihan={"suhu": ["ice"], "oat": True},
        komposisiId="Gelas beku, susu racikan RUF, lalu espresso dituang di atasnya."),
    "Mont Blanc": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "jus jeruk", "warna": W["jeruk"], "t": 0.38},
                           {"nama": "coldbrew", "warna": W["kopi-hitam"], "t": 0.34},
                           {"nama": "soft cream", "warna": W["krim-garam"], "t": 0.12}]},
        pilihan={"suhu": ["ice"], "oat": False},
        komposisiId="Coldbrew dan jus jeruk, ditutup soft cream."),
    "Barista breakfast": dict(
        model={"jenis": "cangkir", "kecil": True, "permukaan": W["espresso"], "crema": "#b0703a"},
        pilihan={"suhu": ["hot"], "oat": False},
        komposisiId="Satu shot espresso dan susu panas, disajikan terpisah."),
    "Manual brew": dict(
        model={"jenis": "gelas", "es": False, "pendek": True,
               "lapisan": [{"nama": "kopi seduh V60", "warna": "#7a3a16", "t": 0.7, "bening": True}]},
        pilihan={"suhu": ["hot", "ice"], "oat": False},
        komposisiId="Biji arabika pilihan, diseduh manual dengan metode V60."),
    "Americano": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "americano", "warna": W["kopi-hitam"], "t": 0.6}]},
        pilihan={"suhu": ["ice", "hot"], "oat": False},
        komposisiId="Double espresso dan air."),
    "Orange Americano": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "jus jeruk", "warna": W["jeruk"], "t": 0.4},
                           {"nama": "americano", "warna": W["kopi-hitam"], "t": 0.32}]},
        pilihan={"suhu": ["ice"], "oat": False},
        komposisiId="Double espresso, jus jeruk, perasan lemon, dan air."),
    "Cappuccino": dict(
        model={"jenis": "cangkir", "permukaan": "#c79b6c", "busa": True, "latteArt": True},
        pilihan={"suhu": ["hot", "ice"], "oat": True},
        komposisiId="Satu shot espresso dan susu yang dikukus berbusa tebal."),
    "Magic latte": dict(
        model={"jenis": "cangkir", "kecil": True, "permukaan": "#a87548", "latteArt": True},
        pilihan={"suhu": ["hot"], "oat": True},
        komposisiId="Double ristretto dan susu kukus, rasa kopi lebih pekat."),
    "Sea salt latte": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "aren", "warna": W["aren"], "t": 0.1},
                           {"nama": "latte", "warna": W["latte"], "t": 0.48},
                           {"nama": "krim garam laut", "warna": W["krim-garam"], "t": 0.16}]},
        pilihan={"suhu": ["ice", "hot"], "oat": True},
        komposisiId="Gula aren, susu, espresso, dan krim garam laut di atasnya."),
    "Matcha latte": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "susu", "warna": W["susu"], "t": 0.45},
                           {"nama": "matcha", "warna": W["matcha"], "t": 0.22}]},
        pilihan={"suhu": ["ice", "hot"], "oat": True},
        komposisiId="Matcha Jepang premium dan susu."),
    "Ichigo Matcha": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "susu", "warna": W["susu"], "t": 0.36},
                           {"nama": "matcha", "warna": W["matcha"], "t": 0.24},
                           {"nama": "krim stroberi", "warna": W["stroberi"], "t": 0.14}]},
        pilihan={"suhu": ["ice"], "oat": True},
        komposisiId="Matcha Jepang premium, susu, dan krim stroberi di atasnya."),
    "Matcha sea salt": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "matcha susu", "warna": W["matcha-susu"], "t": 0.56},
                           {"nama": "krim garam laut", "warna": W["krim-garam"], "t": 0.16}]},
        pilihan={"suhu": ["ice", "hot"], "oat": True},
        komposisiId="Matcha Jepang premium, susu, dan krim garam laut di atasnya."),
    "Dirty Matcha": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "matcha", "warna": W["matcha"], "t": 0.22},
                           {"nama": "susu", "warna": W["susu"], "t": 0.34},
                           {"nama": "espresso", "warna": W["espresso"], "t": 0.14}]},
        pilihan={"suhu": ["ice"], "oat": True},
        komposisiId="Matcha Jepang premium, susu, dan espresso."),
    "Choco sea salt": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "coklat", "warna": W["coklat-susu"], "t": 0.56},
                           {"nama": "krim garam laut", "warna": W["krim-garam"], "t": 0.16}]},
        pilihan={"suhu": ["ice", "hot"], "oat": True},
        komposisiId="Coklat premium, susu, dan krim garam laut di atasnya."),
    "Choco Orange": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "jus jeruk", "warna": W["jeruk"], "t": 0.26},
                           {"nama": "coklat", "warna": W["coklat"], "t": 0.42}]},
        pilihan={"suhu": ["ice"], "oat": False},
        komposisiId="Coklat premium dengan jus jeruk."),
    "Purple Mood": dict(
        # Foto 2026-12-02/04-05: gelas rocks bergaris di tatakan bulat kayu terang, cairan ungu tua
        # kemerahan (telang + asam jeruk nipis), busa putih penuh di atas, irisan jeruk nipis kering.
        model={"jenis": "gelas", "es": True, "gelas": "rocks", "tatakan": "bulat",
               "busa": {"tebal": 0.008}, "garnish": "jeruk-kering",
               "lapisan": [{"nama": "teh telang-jeruk", "warna": W["telang-jeruk"], "t": 0.6, "bening": True},
                           {"nama": "leci-mint", "warna": "#5e2c58", "t": 0.26, "bening": True}]},
        pilihan={"suhu": ["ice"], "oat": False},
        komposisiId="Leci, mint, rasa jeruk nipis, dan teh bunga telang."),
    "Like Apple": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "stroberi-leci", "warna": "#e8687e", "t": 0.5, "bening": True},
                           {"nama": "krim apel-mint", "warna": W["apel"], "t": 0.15}]},
        pilihan={"suhu": ["ice"], "oat": True},
        komposisiId="Stroberi, leci, perasan lemon, apel hijau, dan krim mint di atasnya."),
    "Osmanthus cloud": dict(
        model={"jenis": "gelas", "es": True,
               "lapisan": [{"nama": "teh osmanthus", "warna": W["teh-hitam"], "t": 0.52, "bening": True},
                           {"nama": "krim kelapa", "warna": W["krim-kelapa"], "t": 0.16}]},
        pilihan={"suhu": ["ice"], "oat": True},
        komposisiId="Bunga osmanthus, teh hitam, dan krim santan di atasnya."),
    "Butter Croissant": dict(
        model={"jenis": "piring", "isi": "croissant", "nampan": True},
        pilihan=None,
        komposisiId="Croissant mentega dari etalase kasir."),
    "Spaghetti Bolognese": dict(
        # Semua makanan berpiring memakai piring lonjong putih 25 x 15 cm (foto 2026-12-02/03,
        # diukur langsung). Piring bulat (foto 26-27) belum diukur dan belum tahu dipakai menu apa.
        model={"jenis": "piring", "isi": "spaghetti", "piring": "lonjong"},
        pilihan=None,
        komposisiId="Daging cincang dengan saus tomat, disajikan dengan roti bawang putih."),
    "Nasi Goreng Jawa": dict(
        model={"jenis": "piring", "isi": "nasi-goreng", "piring": "lonjong"},
        pilihan=None,
        komposisiId="Nasi, potongan ayam, telur ceplok, saus jawa racikan RUF, dan kerupuk."),
    "Chicken Parmigiana": dict(
        model={"jenis": "piring", "isi": "parmigiana", "piring": "lonjong"},
        pilihan=None,
        komposisiId="Dada ayam goreng bertepung roti, saus tomat, keju mozzarella, kentang goreng, dan slaw."),
    "Mix Platter 1": dict(
        # Foto 2026-12-02/01-02: piring oval stainless beralas kertas bermotif "R·U·F · ARE U FINE ?"
        model={"jenis": "piring", "isi": "mix-platter", "piring": "stainless"},
        pilihan=None,
        komposisiId="Pop chicken, kentang goreng, dan wonton goreng."),
    "Singaporean Toast": dict(
        model={"jenis": "piring", "isi": "toast", "piring": "lonjong"},
        pilihan=None,
        komposisiId="Roti gandum, mentega, dan selai kaya."),
    # PLACEHOLDER: model Banana fry masih perkiraan sampai ada foto & ukuran asli (food.js BANANA_FRY)
    "Banana fry": dict(
        model={"jenis": "piring", "isi": "banana-fry"},
        pilihan=None,
        komposisiId="Pisang goreng tepung dengan saus gula aren. Tambah keju +Rp5.000."),
}

# Urutan tampil di meja per kategori (maks 5)
URUTAN_3D = {
    "signature": ["Dirty Latte", "Mont Blanc", "Barista breakfast", "Manual brew"],
    "coffee": ["Americano", "Cappuccino", "Sea salt latte", "Orange Americano", "Magic latte"],
    "matcha": ["Matcha latte", "Ichigo Matcha", "Dirty Matcha", "Matcha sea salt"],
    "non-coffee": ["Choco sea salt", "Purple Mood", "Like Apple", "Osmanthus cloud", "Choco Orange"],
    "food": ["Chicken Parmigiana", "Spaghetti Bolognese", "Nasi Goreng Jawa"],
    "snack": ["Mix Platter 1", "Butter Croissant", "Singaporean Toast", "Banana fry"],
}

EXTRA = {"oat": {"label": "Oat milk", "harga": 10000}}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def parse_harga(teks):
    """'38' -> (38000, True); '35?' -> (35000, False); '35/55' -> (35000, True, 55000)."""
    t = teks.strip()
    # Catatan sumber dalam kurung, mis. "40 (PDF 2024)": angkanya bukan harga,
    # dan harga dari sumber lama dianggap belum pasti.
    catatan = re.search(r"\(.*?\)", t)
    t = re.sub(r"\(.*?\)", "", t).strip()
    if not t or t == "?":
        return None, False, None
    pasti = "?" not in t and not catatan
    angka = [int(x) * 1000 for x in re.findall(r"\d+", t)]
    if not angka:
        return None, False, None
    return angka[0], pasti, (angka[1] if len(angka) > 1 else None)


def main():
    if not MENU_MD.exists():
        raise SystemExit(f"MENU.md tidak ditemukan di {MENU_MD}. Beri path-nya sebagai argumen.")
    teks = MENU_MD.read_text(encoding="utf-8")
    items = []
    bagian = None
    berhenti = False
    for baris in teks.splitlines():
        if baris.startswith("## Kandidat"):
            berhenti = True
        if berhenti:
            break
        m = re.match(r"^###\s+(.+)$", baris)
        if m:
            judul = m.group(1)
            bagian = next((k for k in BAGIAN_KE_KATEGORI if judul.startswith(k)), None)
            continue
        if not bagian or not baris.startswith("|"):
            continue
        sel = [c.strip() for c in baris.strip().strip("|").split("|")]
        if sel[0] in ("Menu", "") or set(sel[0]) <= set("-: "):
            continue
        if sel[0].startswith("_("):
            continue  # menu tak terbaca
        nama = sel[0].replace("★", "").strip()
        rekom = "★" in sel[0] or bagian == "SGNTR"
        harga, pasti, harga2 = parse_harga(sel[1] if len(sel) > 1 else "")
        komposisi = sel[2] if len(sel) > 2 else ""
        if bagian == "Pastry":
            # kolom ke-3 pastry berisi catatan, bukan komposisi
            komposisi = ""
        if komposisi in ("?",):
            komposisi = ""
        item = {
            "id": slug(nama),
            "nama": nama,
            "kategori": BAGIAN_KE_KATEGORI[bagian],
            "bagian": bagian,
            "harga": harga,
            "hargaPasti": pasti,
            "rekomendasi": rekom,
            "komposisi": komposisi,
        }
        if harga2:
            item["hargaBesar"] = harga2
        if nama in MODEL_3D:
            extra = MODEL_3D[nama]
            item["komposisiId"] = extra["komposisiId"]
            item["model"] = extra["model"]
            if extra["pilihan"]:
                item["pilihan"] = extra["pilihan"]
        items.append(item)

    nama_ada = {i["nama"] for i in items}
    hilang = [n for n in MODEL_3D if n not in nama_ada]
    if hilang:
        raise SystemExit(f"Menu 3D tidak ditemukan di MENU.md: {hilang}")

    id_by_nama = {i["nama"]: i["id"] for i in items}
    data = {
        "sumber": "MENU.md (menu cetak RUF, difoto 24 Nov 2026; bagian tak terbaca dilengkapi dari menu Drive Mei 2024). Harga sebelum pajak.",
        "kategori": [
            {**k, "tampil3d": [id_by_nama[n] for n in URUTAN_3D[k["id"]]]} for k in KATEGORI
        ],
        "extra": EXTRA,
        "menu": items,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(items)} menu, {len(MODEL_3D)} punya model 3D -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
