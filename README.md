# Menu 3D Interaktif — RUF Coffee & Eatery (prototipe 1)

Menu berbasis web yang dibuka dari QR di meja. Pengunjung melihat minuman dan makanan RUF di atas
meja kayu 3D, memutar dan memperbesar dengan jari, mengetuk menu untuk melihat harga dan komposisi,
dan (untuk minuman tertentu) memilih Es/Panas atau oat milk, lalu tampilan dan harganya ikut berubah.
Menu yang pertama kali diketuk "disajikan" di depan pengunjung (es dijatuhkan, lapisan dituang,
latte art muncul, makanan ditata ke piring), minuman berlapis bisa dibongkar per lapisan, gelas es
berembun, minuman panas beruap, dan suasana ruangan bisa diganti siang/malam.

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
`#non-coffee`, `#food`, `#snack`, `#signature`.
`#semua` membuka daftar lengkap semua menu.

**Halaman portofolio** (masalah mitra, solusi, peran anggota, galeri, tautan):
https://theluckybro.github.io/ruf-menu-3d/portofolio.html, atau `http://localhost:5520/portofolio.html`
saat `npm run dev`. Dari menu: "Semua menu" → gulir ke bawah → "Tentang proyek ini".
Halaman ini entri Vite kedua (`vite.config.js` → `build.rollupOptions.input`), jadi bundel halaman menu
tidak ikut membesar; Three.js dibagi sebagai chunk bersama.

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
| | Bongkar lapisan (exploded view): cairan dipotong jadi irisan per lapisan, tiap bagian ditranslasikan menjauh (irisan naik bertingkat, es keluar radial lewat matriks instance, sedotan terangkat) | [`src/scene/bongkar.js`](src/scene/bongkar.js) `terapkan()` |
| | Animasi penyajian: es jatuh (gravitasi + pantulan) lalu mengapung mengikuti permukaan; komponen makanan jatuh berurutan ke piring | [`src/scene/sajian.js`](src/scene/sajian.js) `rencanaGelas()`, `rencanaPiring()` |
| | Model Blender (.glb) memakai duplikat bertaut: satu mesh ayam/wonton digambar beberapa kali dengan matriks transformasi berbeda | [`blender/buat-model.py`](blender/buat-model.py) `salin_tertaut()` |
| | Es batu: satu `InstancedMesh` dengan matriks per kubus (`Matrix4.compose`) | [`src/models/glass.js`](src/models/glass.js) `buatGelas()` |
| **Kontrol kamera** | OrbitControls: geser satu jari = putar, cubit = zoom; tanpa pan; damping | [`src/scene/setup.js`](src/scene/setup.js) `buatSetup()` |
| | Batas kamera: sudut polar maks ~70° (tidak menembus meja), jarak min/maks | `setup.js`, [`src/scene/cameraRig.js`](src/scene/cameraRig.js) `batasUmum()` |
| | Animasi kamera fokus: meluncur di lintasan bola (Spherical), lalu kembali | `cameraRig.js` `fokus()`, `kembali()`, `terbang()` |
| | Kamera otomatis memuat semua menu sesuai FOV dan rasio layar | `cameraRig.js` `jarakUmum()`, `jarakMuat()` |
| | View offset: objek tetap di tengah area yang tidak tertutup kartu | `setup.js` `terapkanOffset()` (`camera.setViewOffset`) |
| | Kamera naik menyesuaikan tinggi model saat dibongkar; menu yang diketuk sambil masih meluncur tetap terbidik (memakai posisi akhirnya) | `cameraRig.js` `fokus(menu, { tambahTinggi })` |
| **Pencahayaan** | HemisphereLight (cahaya ruang), DirectionalLight hangat + bayangan, PointLight lampu dinding, IBL dari RoomEnvironment | [`src/scene/environment.js`](src/scene/environment.js) bagian "Cahaya" |
| | Bayangan lembut PCF (radius 4, 1024², frustum sempit di meja) + bayangan kontak (blob) murah | `environment.js`, `models/index.js` (blob) |
| | Suasana siang/malam (tombol ☾/☀ di header, awal mengikuti jam HP): siang = matahari serong dari jendela; malam = lampu gantung kuning di atas meja (DirectionalLight dipindah ke atas meja, bayangan bergeser), cahaya ruang kebiruan, lampu dinding lebih terang. Warna & intensitas semua cahaya, posisi cahaya utama (lintasan busur), latar, kabut, IBL, dan eksposur di-lerp ±1,4 detik | [`src/scene/suasana.js`](src/scene/suasana.js) `terapkan()` |
| **Shading / material** | Kaca: `MeshPhysicalMaterial` transmission (refraksi isi gelas); kaca beku Dirty Latte (roughness tinggi) | [`src/scene/materials.js`](src/scene/materials.js) `kaca`, `kacaBeku` |
| | Cairan berlapis: satu `LatheGeometry` dengan warna per-verteks, batas lapisan dibaurkan | `glass.js` `geoCairan()` |
| | Keramik toska & putih: `MeshPhysicalMaterial` clearcoat | `materials.js` `keramikToska`, `keramikPutih` |
| | Kayu meja (map foto), kayu walnut tatakan, makanan (vertex color + noise) | `environment.js`, [`src/models/food.js`](src/models/food.js) |
| | Logam stainless (metalness 1) yang memantulkan environment map: piring Mix Platter 1 | `materials.js` `stainless`, [`src/models/plate.js`](src/models/plate.js) |
| | Tone mapping Neutral (warna merek tetap setia) | `setup.js` |
| | Uap minuman panas: `ShaderMaterial` buatan sendiri. Vertex shader = billboard silindris (selalu menghadap kamera tapi tetap tegak) + goyangan sinus; fragment shader = fbm noise 4 oktaf dengan domain warping, digulir ke atas terhadap waktu, alfa dipudarkan di tepi | [`src/models/uap.js`](src/models/uap.js) |
| | Kaca berembun pada minuman dingin: `MeshPhysicalMaterial` transmission + normal map butir air + roughness map kabut (butir & jejak aliran bening, kabut buram) | `materials.js` `kacaEmbun`, `kacaBekuEmbun` |
| **Pemetaan tekstur** | Meja: foto 21 (dipotong, 1024×768) dengan UV `ExtrudeGeometry` dipetakan lewat `repeat`/`offset` | [`src/scene/textures.js`](src/scene/textures.js) `muatTeksturMeja()`, `environment.js` |
| | Logo R·U·F digrafir di tatakan gelas (CanvasTexture) | `textures.js` `buatTeksturTatakan()`, [`src/ui/logo.js`](src/ui/logo.js) |
| | Kartu meja "MENU" berlogo (CanvasTexture) | `textures.js` `buatTeksturKartuMeja()` |
| | Tekstur warna hasil *bake* Blender (UV Smart Project → bake Cycles → JPEG di dalam .glb): ayam tepung, mozzarella, pop chicken, wonton | [`blender/buat-model.py`](blender/buat-model.py) `material_bake()` |
| | Kertas alas "R·U·F · ARE U FINE ?" (CanvasTexture) pada bidang yang verteksnya mengikuti lekuk piring | `textures.js` `buatTeksturKertasRuf()`, `plate.js` `geoKertasAlas()` |
| | Lantai keramik 60×60 (tekstur ubin di-repeat) dan dinding putih berlis biru | `textures.js` `buatTeksturLantai()`, `buatTeksturDinding()` |
| | Latte art (hati/rosetta) di permukaan cangkir | `textures.js` `buatTeksturLatteArt()` |
| | Embun: dua `DataTexture` 512² yang bisa diulang. Normal map diturunkan (selisih terpusat) dari height field butir air berbentuk kubah + jejak aliran; roughness map dari peta "bening". UV gelas diganti ke satuan meter (1 tile = 10 cm) supaya butir berukuran nyata 0,2–2,8 mm | `textures.js` `buatTeksturEmbun()`, [`src/models/glass.js`](src/models/glass.js) `uvMeter()` |
| **Interaktivitas** | Ketuk menu (raycasting ke proxy silinder; ketuk dibedakan dari geser) | [`src/interaction/picking.js`](src/interaction/picking.js) |
| | Kartu info: nama, ★ rekomendasi, komposisi, harga Rp | [`src/ui/ui.js`](src/ui/ui.js) `buatKartu()` |
| | Tab kategori (bisa panah kiri/kanan) + daftar menu yang bisa diketuk | `ui.js` `buatTab()`, `isiDaftar()` |
| | Daftar semua menu (70 item, dikelompokkan seperti menu cetak, bisa dicari nama/bahan). Menu ber-model 3D (tanda "3D") membuka kategorinya dan kamera terbang ke menu itu; menu lain membuka kartu harga & komposisi | `ui.js` `buatDaftarSemua()`, `main.js` `pilihDariDaftar()` |
| | Filter cepat di "Semua menu": "Semua", "Bisa dilihat 3D", dan chip per kategori (bisa digabung dengan pencarian; hasil kosong diberi pesan) | `ui.js` `buatDaftarSemua()` (`filter`, `saring()`) |
| | Halaman portofolio dengan pratinjau 3D Ichigo Matcha yang berputar pelan, dirender hanya saat terlihat (`IntersectionObserver` + `setAnimationLoop`); diam bila `prefers-reduced-motion` | [`portofolio.html`](portofolio.html), [`src/portofolio.js`](src/portofolio.js) |
| | Kustomisasi: Es/Panas (gelas ↔ cangkir, es muncul/hilang) dan oat milk (warna susu + harga +Rp10.000) | `ui.js` `isiPilihan()`, `models/index.js` `modelInti()`, `glass.js` `warnaLapisan()` |
| | Penyajian otomatis saat menu pertama kali diketuk dan saat Es ↔ Panas diganti; tombol "Sajikan ulang". Permukaan cairan naik per lapisan dengan memipihkan verteks LatheGeometry di atas level tiap frame (warna verteks ikut), aliran tuang berwarna lapisan, busa naik, garnish jatuh, sedotan masuk; cangkir: kopi naik lalu latte art memudar masuk | [`src/scene/sajian.js`](src/scene/sajian.js), `main.js` `bukaMenu()` |
| | Tombol "Lihat lapisan" (gelas berlapis): label nama lapisan berupa HTML yang menempel pada titik 3D (Vector3.project tiap frame), pindah sisi bila tidak muat dan tidak saling tumpuk; ikut berubah saat oat milk dipilih | `bongkar.js` `posisikanLabel()`, `ui.js` `aturAksi()` |
| | Tombol suasana siang/malam (tersimpan di `localStorage`) | `ui.js` `pasangTombolSuasana()` |
| | Pilihan es (Normal / No ice): menghapus instance es batu, menghilangkan embun kondensasi kaca, dan menurunkan permukaan cairan | ui.js isiPilihan(), models/glass.js buatGelas() |

## Struktur

```
src/
  portofolio.js/.css    halaman portofolio (entri kedua) + pratinjau 3D memakai buatModelMenu()
  main.js               alur aplikasi: pembuka -> scene -> kategori -> fokus/kartu
  data/menu.json        hasil konversi MENU.md (70 menu, 24 punya model 3D)
  anim/tween.js         tween kecil + easing (tanpa library)
  scene/                renderer & loop, ruang & cahaya, tekstur, material, tata letak meja, kamera,
                        suasana.js (siang/malam), bongkar.js (lapisan), sajian.js (animasi penyajian)
  models/               model prosedural per jenis + glb.js (memuat model Blender, cadangan: prosedural)
                        + uap.js (shader uap)
  interaction/          raycasting ketuk
  ui/                   logo, tab, daftar, kartu info
public/textures/        meja-pinus.jpg (dari foto 21, 1024×768, 66 KB)
public/models/          parmigiana.glb, mix-platter.glb (hasil blender/buat-model.py)
blender/                buat-model.py (skrip Blender: geometri, UV, bake tekstur, ekspor GLB)
scripts/                menu-md-ke-json.py
```

## Model Blender

Bagian makanan yang paling butuh detail permukaan dibuat di Blender 5.3 lewat skrip Python,
jadi bisa dibuat ulang kapan saja dan setiap langkahnya tercatat:

| File | Isi | Ukuran |
|---|---|---|
| `public/models/parmigiana.glb` | 3 potong ayam bertepung roti (1 mesh, 3 duplikat bertaut) + mozzarella dibakar | ±275 KB |
| `public/models/mix-platter.glb` | 4 pop chicken (1 mesh) + 2 wonton goreng (1 mesh) | ±235 KB |

Alur di [`blender/buat-model.py`](blender/buat-model.py):
1. Geometri dengan bmesh: bola ikosahedron diubah jadi superelipsoid (balok membulat) atau grid
   yang dilengkungkan, lalu digeser noise Perlin (`mathutils.noise`) di 2–3 skala: gumpalan, remah, butir.
2. Decimate (Collapse) supaya ringan di HP, lalu UV dengan Smart UV Project.
3. Warna dibangun dengan node shader prosedural (Noise Texture, Map Range, Mix):
   remah terang/gelap, olesan saus tomat di permukaan atas, bintik gosong keju, gelembung minyak wonton.
4. Warna di-*bake* (Cycles, Diffuse → Color) ke tekstur gambar, lalu material diganti Principled BSDF +
   tekstur itu, karena node prosedural tidak bisa dibaca glTF/three.js.
5. Ekspor GLB (Y ke atas, tekstur JPEG). Duplikat bertaut membuat mesh disimpan sekali.

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/buat-model.py -- public/models
```

Argumen kedua (opsional) adalah folder untuk menyimpan file `.blend` agar bisa dibuka dan diedit manual.
Di aplikasi, [`src/models/glb.js`](src/models/glb.js) memuat GLB saat layar pembuka. Kentang goreng, slaw,
piring, dan kertas alas tetap prosedural (kentang sebagai `InstancedMesh` jauh lebih hemat). Kalau GLB gagal
dimuat, `food.js` memakai versi prosedural ayam/keju/pop chicken/wonton.

Menambah model `.glb` lain: daftarkan di `DAFTAR` (`glb.js`), lalu ambil dengan `ambilGlb(kunci)` di modelnya.
Sisa aplikasi hanya memakai `userData.tinggi` dan `userData.jejak` (tinggi dan jari-jari alas model, dalam meter).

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
Per 9 Des 2026: JS 229 KB gzip (ditambah GLTFLoader) dan model Blender ±510 KB; angka draw call di atas
belum diukur ulang sejak tab Snack dan model Blender ditambahkan.

Diukur ulang 15 Des 2026 (setelah uap, embun, bongkar, penyajian, suasana; viewport 514×529, pixel ratio 1,5,
pandangan umum): Signature 83, Coffee 103, Matcha 86, Non-coffee 108, Food 58, Snack 70 draw call;
49–79 ribu segitiga; 24 tekstur, 28 program shader. JS 237 KB gzip. Uap menambah 3 draw call per minuman panas.

Langkah hemat yang dipakai:
- render hanya saat ada yang bergerak (kamera, tween, menu berputar); bayangan juga diperbarui hanya saat itu
- uap: bila hanya uap yang bergerak, frame digambar ~30 kali per detik tanpa memperbarui peta bayangan;
  satu material uap dipakai bersama sehingga waktu shader cukup diperbarui sekali per frame
- embun: tekstur dibuat sekali (512², dibagi semua gelas es), animasi penyajian mengubah ±2.500 verteks cairan per frame di CPU
- `prefers-reduced-motion`: penyajian dilewati, uap diam, pergantian suasana dan bongkar langsung tanpa animasi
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
  WSTRN, Asians, Rice Bowl jadi "Food"; Snacks, Toast, Dessert, dan Pastry jadi "Snack"
  (dipisah 9 Des 2026 karena satu tab maksimal 5 menu 3D).
- **Piring**: semua makanan berpiring memakai piring putih lonjong 25 × 15 cm (diukur di RUF).
  Mix Platter 1 memakai piring oval stainless ±23 × 16 cm (perkiraan dari foto, belum diukur).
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

- Model Blender baru untuk Chicken Parmigiana dan Mix Platter 1; menu lain masih prosedural.
  Foto menu asli dari 4 sisi masih ditunggu.
- Uji di HP fisik dan validasi ke mitra.
- 46 menu belum punya model 3D (tetap bisa dibuka dari "Semua menu" untuk harga dan komposisi).

## Catatan penggunaan AI

| Tanggal | Bagian | AI |
|---|---|---|
| 15 Des 2026 | Halaman portofolio (`portofolio.html`, `src/portofolio.js`, `src/portofolio.css`, entri kedua di `vite.config.js`), filter cepat "Semua menu" (`src/ui/ui.js`, `src/style.css`), pembaruan README ini. Teks portofolio masih draf AI dan diganti dengan tulisan anggota sendiri | Claude Opus 5.5 (Claude Code) |
