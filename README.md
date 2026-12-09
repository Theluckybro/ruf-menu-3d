# Menu 3D Interaktif — RUF Coffee & Eatery (prototipe 1)

Menu berbasis web yang dibuka dari QR di meja. Pengunjung melihat minuman dan makanan RUF di atas
meja kayu 3D, memutar dan memperbesar dengan jari, mengetuk menu untuk melihat harga dan komposisi,
dan (untuk minuman tertentu) memilih Es/Panas atau oat milk, lalu tampilan dan harganya ikut berubah.

Stack: Three.js r186 + Vite, JavaScript biasa (tanpa framework). Arah visual ada di [`DESIGN.md`](DESIGN.md).

## Menjalankan

**Demo publik: https://theluckybro.github.io/ruf-menu-3d/**

```powershell
npm install
npm run dev        # http://localhost:5520, juga bisa dibuka dari HP di jaringan yang sama
npm run build      # hasil statis di dist/
```

Deploy otomatis: setiap push ke branch `main` di repo publik
[Theluckybro/ruf-menu-3d](https://github.com/Theluckybro/ruf-menu-3d) dibangun dan dipasang ke
GitHub Pages oleh [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
Repo publik itu hanya berisi folder aplikasi ini; catatan mitra, foto kunjungan, dan `MENU.md`
ada di repo kuliah yang privat.

Di jaringan yang menolak sertifikat npm, jalankan dulu `$env:NODE_OPTIONS = '--use-system-ca'`.

Membuka kategori tertentu langsung lewat URL (berguna untuk QR terpisah): `…/#coffee`, `#matcha`,
`#non-coffee`, `#food`, `#signature`.

Data menu (`src/data/menu.json`) dibuat dari `MENU.md` (daftar menu yang disalin dari menu cetak RUF).
Setelah MENU.md diubah:

```powershell
python scripts/menu-md-ke-json.py            # mencari ../MENU.md
python scripts/menu-md-ke-json.py path/ke/MENU.md
```

## Syarat FP → file/fungsi yang memenuhinya

| Syarat FP | Yang terlihat di aplikasi | File / fungsi |
|---|---|---|
| **Transformasi** | Transisi kategori: menu lama bergeser keluar sambil mengecil dan berputar, menu baru masuk dari sisi lain dengan pantulan skala | [`src/scene/menuTable.js`](src/scene/menuTable.js) `tampilkan()` |
| | Menu yang difokus berputar terus pada sumbu Y | `menuTable.js` callback `tiapFrame` + `fokus()` |
| | Menu lain mengecil dan minggir saat satu menu difokus | `menuTable.js` `minggir()` |
| | Ganti Es/Panas: model lama mengecil-berputar, model baru tumbuh | `menuTable.js` `gantiModel()` |
| | Hierarki objek: menu → grup "putar" → gelas → tatakan/cairan/es/sedotan | [`src/models/index.js`](src/models/index.js) `buatModelMenu()` |
| | Es batu: satu `InstancedMesh` dengan matriks per kubus (`Matrix4.compose`) | [`src/models/glass.js`](src/models/glass.js) `buatGelas()` |
| **Kontrol kamera** | OrbitControls: geser satu jari = putar, cubit = zoom; tanpa pan; damping | [`src/scene/setup.js`](src/scene/setup.js) `buatSetup()` |
| | Batas kamera: sudut polar maks ~70° (tidak menembus meja), jarak min/maks | `setup.js`, [`src/scene/cameraRig.js`](src/scene/cameraRig.js) `batasUmum()` |
| | Animasi kamera fokus: meluncur di lintasan bola (Spherical), lalu kembali | `cameraRig.js` `fokus()`, `kembali()`, `terbang()` |
| | Kamera otomatis memuat semua menu sesuai FOV dan rasio layar | `cameraRig.js` `jarakUmum()`, `jarakMuat()` |
| | View offset: objek tetap di tengah area yang tidak tertutup kartu | `setup.js` `terapkanOffset()` (`camera.setViewOffset`) |
| **Pencahayaan** | HemisphereLight (cahaya ruang), DirectionalLight hangat + bayangan, PointLight lampu dinding, IBL dari RoomEnvironment | [`src/scene/environment.js`](src/scene/environment.js) bagian "Cahaya" |
| | Bayangan lembut PCF (radius 4, 1024², frustum sempit di meja) + bayangan kontak (blob) murah | `environment.js`, `models/index.js` (blob) |
| **Shading / material** | Kaca: `MeshPhysicalMaterial` transmission (refraksi isi gelas); kaca beku Dirty Latte (roughness tinggi) | [`src/scene/materials.js`](src/scene/materials.js) `kaca`, `kacaBeku` |
| | Cairan berlapis: satu `LatheGeometry` dengan warna per-verteks, batas lapisan dibaurkan | `glass.js` `geoCairan()` |
| | Keramik toska & putih: `MeshPhysicalMaterial` clearcoat | `materials.js` `keramikToska`, `keramikPutih` |
| | Kayu meja (map foto), kayu walnut tatakan, makanan (vertex color + noise) | `environment.js`, [`src/models/food.js`](src/models/food.js) |
| | Tone mapping Neutral (warna merek tetap setia) | `setup.js` |
| **Pemetaan tekstur** | Meja: foto 21 (dipotong, 1024×768) dengan UV `ExtrudeGeometry` dipetakan lewat `repeat`/`offset` | [`src/scene/textures.js`](src/scene/textures.js) `muatTeksturMeja()`, `environment.js` |
| | Logo R·U·F digrafir di tatakan gelas (CanvasTexture) | `textures.js` `buatTeksturTatakan()`, [`src/ui/logo.js`](src/ui/logo.js) |
| | Kartu meja "MENU" berlogo (CanvasTexture) | `textures.js` `buatTeksturKartuMeja()` |
| | Lantai keramik 60×60 (tekstur ubin di-repeat) dan dinding putih berlis biru | `textures.js` `buatTeksturLantai()`, `buatTeksturDinding()` |
| | Latte art (hati/rosetta) di permukaan cangkir | `textures.js` `buatTeksturLatteArt()` |
| **Interaktivitas** | Ketuk menu (raycasting ke proxy silinder; ketuk dibedakan dari geser) | [`src/interaction/picking.js`](src/interaction/picking.js) |
| | Kartu info: nama, ★ rekomendasi, komposisi, harga Rp | [`src/ui/ui.js`](src/ui/ui.js) `buatKartu()` |
| | Tab kategori (bisa panah kiri/kanan) + daftar menu yang bisa diketuk | `ui.js` `buatTab()`, `isiDaftar()` |
| | Kustomisasi: Es/Panas (gelas ↔ cangkir, es muncul/hilang) dan oat milk (warna susu + harga +Rp10.000) | `ui.js` `isiPilihan()`, `models/index.js` `modelInti()`, `glass.js` `warnaLapisan()` |

## Struktur

```
src/
  main.js               alur aplikasi: pembuka -> scene -> kategori -> fokus/kartu
  data/menu.json        hasil konversi MENU.md (70 menu, 22 punya model 3D)
  anim/tween.js         tween kecil + easing (tanpa library)
  scene/                renderer & loop, ruang & cahaya, tekstur, material, tata letak meja, kamera
  models/               model prosedural sementara, satu modul per jenis (ganti dengan .glb nanti)
  interaction/          raycasting ketuk
  ui/                   logo, tab, daftar, kartu info
public/textures/        meja-pinus.jpg (dari foto 21, 1024×768, 66 KB)
scripts/                menu-md-ke-json.py
```

Mengganti model dengan `.glb` dari Blender: ubah `modelInti()` di `src/models/index.js`
(mis. `GLTFLoader` dengan kunci `item.id`). Sisa aplikasi hanya memakai `userData.tinggi` dan
`userData.jejak` (tinggi dan jari-jari alas model, dalam meter).

## Performa (diukur 25 Nov 2026, viewport 375×812, pixel ratio 1,75)

| Kategori | Draw call / frame | Segitiga |
|---|---|---|
| Signature | 77 | 49 ribu |
| Coffee | 97 | 66 ribu |
| Matcha | 86 | 59 ribu |
| Non-coffee | 101 | 72 ribu |
| Food | 75 | 56 ribu |

Draw call di atas sudah termasuk pass bayangan dan pass transmisi kaca. 13 tekstur, 16–19 program shader.
Unduhan build: JS 211 KB gzip (sebagian besar Three.js), font 45 KB (woff2, latin saja),
tekstur meja 66 KB → diperkirakan < 3 detik di 4G.

Langkah hemat yang dipakai:
- render hanya saat ada yang bergerak (kamera, tween, menu berputar); bayangan juga diperbarui hanya saat itu
- pixel ratio dibatasi 1,75 dan turun otomatis (×0,7) bila rata-rata frame > 28 ms
- pass transmisi kaca dirender setengah resolusi (`transmissionResolutionScale`)
- dudukan akrilik kartu memakai transparansi biasa, bukan transmission (di kategori Food draw call 114 → 75)
- geometri & material dibagi antar menu; es batu dan taburan peterseli memakai `InstancedMesh`; mie dari 26 tabung di-merge jadi satu
- objek ruang statis (`matrixAutoUpdate = false`); raycasting hanya ke proxy silinder, tanpa rekursi
- shader dikompilasi saat layar pembuka (`compileAsync`)

Screenshot pengujian ada di [`docs/screenshot/`](docs/screenshot/). Belum diuji di HP fisik; angka frame rate HP kelas menengah perlu diukur saat demo ke cafe.

## Asumsi (perlu dikonfirmasi ke pemilik dan barista RUF)

- **Menu yang tampil 3D** per kategori dipilih dari menu bertanda ★ dan kandidat di MENU.md
  (`URUTAN_3D` di `scripts/menu-md-ke-json.py`). Menu lain sudah ada di `menu.json` tapi belum punya model.
- **Kategori aplikasi**: Chocolate, RFRSHMNT, dan Today Special digabung jadi "Non-coffee";
  WSTRN, Asians, Rice Bowl, Snacks, Toast, Dessert, dan Pastry jadi "Food".
- **Semua menu SGNTR dianggap rekomendasi** (judul bagiannya berbintang di menu cetak).
- **Harga Es dan Panas sama**; oat milk +Rp10.000 (dari "Extra: oat milk +10"). Minuman yang di menu
  cetak hanya "on the rock"/beku (Dirty Latte, Mont Blanc, refreshment) hanya tersedia Es.
- **Minuman panas disajikan di cangkir keramik toska** (foto 12); warnanya rata-rata lapisan minuman.
- **Harga bertanda "?"** di MENU.md ditampilkan dengan catatan "Harga masih perlu dicek ke kasir".
  Manual brew 35/55 ditampilkan Rp35.000 dengan catatan ukuran besar Rp55.000.
- **Komposisi** diterjemahkan ke bahasa Indonesia untuk menu 3D; nama menu tetap seperti di menu cetak.
- **Lantai dan dinding** memakai tekstur prosedural (warna diambil dari foto 09/11/18/19) karena foto
  lantai/dinding tegak lurus belum ada, dan foto 10/11 memperlihatkan orang.
- **Logo R·U·F** digambar ulang secara geometris dari foto 03/04 (belum memakai file logo resmi).
- Foto 15 dan 25 (ada password WiFi) dan foto yang memperlihatkan wajah tidak dipakai.

## Belum dikerjakan

- Model `.glb` dari Blender (saat ini prosedural); foto menu asli dari 4 sisi masih ditunggu.
- Uji di HP fisik dan validasi ke mitra.
- Menu tanpa model 3D belum bisa dilihat di aplikasi (hanya di `menu.json`).
