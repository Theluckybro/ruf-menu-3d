import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/jost/latin-600.css";
import "@fontsource/big-shoulders-display/latin-800";
import "./style.css";

import * as THREE from "three";
import data from "./data/menu.json";
import { buatSetup } from "./scene/setup.js";
import { buatRuang } from "./scene/environment.js";
import { muatTeksturMeja, aturAnisotropy } from "./scene/textures.js";
import { buatMejaMenu } from "./scene/menuTable.js";
import { buatKameraRig } from "./scene/cameraRig.js";
import { pasangPicking } from "./interaction/picking.js";
import { pilihanAwal } from "./models/index.js";
import { muatModelGlb } from "./models/glb.js";
import {
  pasangLogo, tutupPembuka, pembukaGagal, tampilkanPetunjuk,
  buatTab, isiDaftar, tampilkanBawah, tinggiBawah, buatKartu, buatDaftarSemua,
} from "./ui/ui.js";

const MIN_PEMBUKA_MS = 1300; // biar animasi logo sempat terbaca, tapi tetap < 3 detik total

pasangLogo();
const mulai = performance.now();

async function utama() {
  const canvas = document.getElementById("scene");
  const setup = buatSetup(canvas);
  aturAnisotropy(setup.renderer);

  // Font dipakai juga di CanvasTexture kartu meja: tunggu sebelum menggambar.
  const [teksturMeja] = await Promise.all([
    muatTeksturMeja(),
    muatModelGlb(), // model Blender (.glb); gagal -> model prosedural
    document.fonts.load("800 64px 'Big Shoulders Display'"),
    document.fonts.load("500 20px Jost"),
  ]);
  buatRuang(setup, teksturMeja);

  const meja = buatMejaMenu(setup);
  const rig = buatKameraRig(setup);
  const byId = new Map(data.menu.map((m) => [m.id, m]));

  let kategoriAktif = -1;
  let menuFokus = null;
  let chip = [];

  const tab = buatTab(data.kategori, pilihKategori);

  const kartu = buatKartu({
    extra: data.extra,
    saatTutup: tutupFokus,
    saatUbah: (opsi) => {
      if (!menuFokus) return;
      const suhuSebelum = menuFokus.userData.opsi?.suhu;
      menuFokus = meja.gantiModel(menuFokus, opsi);
      menuFokus.userData.opsi = opsi;
      meja.fokus(menuFokus);
      // gelas (tinggi) <-> cangkir (pendek): kamera menyesuaikan setelah model baru tumbuh
      if (opsi.suhu !== suhuSebelum) rig.fokus(menuFokus);
    },
  });

  // Daftar semua menu (70 item): menu ber-model membuka kategorinya lalu kamera fokus;
  // menu tanpa model membuka kartu info saja di atas daftar.
  const semua = buatDaftarSemua({ menu: data.menu, saatPilih: pilihDariDaftar, saatTutup: tutupSemua });
  const tombolSemua = document.getElementById("tombol-semua");
  tombolSemua.addEventListener("click", () => bukaSemua(tombolSemua));

  function bukaSemua(pemicu) {
    if (kartu.terbuka) tutupFokus();
    semua.buka(pemicu);
    tampilkanBawah(false);
    history.replaceState(null, "", "#semua");
  }

  function tutupSemua({ kembalikanFokus = true } = {}) {
    if (!semua.terbuka) return;
    if (kartu.terbuka) tutupFokus();
    semua.tutup({ kembalikanFokus });
    tampilkanBawah(true);
    if (kategoriAktif >= 0) history.replaceState(null, "", `#${data.kategori[kategoriAktif].id}`);
  }

  function pilihDariDaftar(item, el) {
    const k = data.kategori.findIndex((kat) => kat.tampil3d.includes(item.id));
    if (k < 0) {
      kartu.buka(item, pilihanAwal(item), el, { tanpa3d: true });
      return;
    }
    tutupSemua({ kembalikanFokus: false });
    const j = data.kategori[k].tampil3d.indexOf(item.id);
    const pindah = k !== kategoriAktif;
    pilihKategori(k);
    // tunggu menu kategori baru selesai masuk (tween ±1 detik) supaya animasi skalanya tidak bertabrakan
    const n = data.kategori[k].tampil3d.length;
    const jeda = !pindah || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : (0.18 + (n - 1) * 0.06 + 0.7) * 1000;
    setTimeout(() => bukaMenu(meja.menus[j], chip[j]), jeda);
  }

  function aturOffsetUmum() {
    setup.aturOffsetBawah(tinggiBawah());
  }

  function pilihKategori(i) {
    if (i === kategoriAktif) return;
    if (kartu.terbuka) tutupFokus({ tanpaKamera: true });
    const arah = i > kategoriAktif ? 1 : -1;
    const pertama = kategoriAktif < 0;
    kategoriAktif = i;
    tab.aktifkan(i);
    // kategori disimpan di URL (#coffee): QR di meja bisa langsung membuka kategori tertentu
    history.replaceState(null, "", `#${data.kategori[i].id}`);
    const items = data.kategori[i].tampil3d.map((id) => byId.get(id));
    const tata = meja.tampilkan(items, arah);
    chip = isiDaftar(items, (j, el) => bukaMenu(meja.menus[j], el));
    aturOffsetUmum();
    rig.aturLayout(tata, { langsung: pertama });
  }

  function bukaMenu(menu, elPemicu) {
    if (!menu || menu.userData.keluar) return;
    menuFokus = menu;
    meja.fokus(menu);
    const item = menu.userData.item;
    kartu.buka(item, menu.userData.opsi ?? pilihanAwal(item), elPemicu);
    tampilkanBawah(false);
    setup.aturOffsetBawah(kartu.tinggi());
    rig.fokus(menu);
  }

  function tutupFokus({ tanpaKamera = false } = {}) {
    if (!kartu.terbuka) return;
    kartu.tutup();
    if (!menuFokus) return; // kartu menu tanpa 3D (dari daftar semua menu): scene tidak berubah
    meja.lepasFokus();
    menuFokus = null;
    tampilkanBawah(true);
    aturOffsetUmum();
    if (!tanpaKamera) rig.kembali();
  }

  pasangPicking({
    canvas,
    camera: setup.camera,
    ambilProxy: () => meja.proxies,
    saatKetuk: (menu) => {
      if (semua.terbuka) return tutupSemua(); // daftar menutupi meja: ketukan di sisa scene menutup daftar
      if (menu === menuFokus) return;
      const j = meja.menus.indexOf(menu);
      bukaMenu(menu, null);
      chip[j]?.blur();
    },
    saatKetukKosong: () => {
      if (semua.terbuka) return tutupSemua();
      if (kartu.terbuka) tutupFokus();
    },
  });

  setup.saatResize(() => {
    if (kategoriAktif < 0) return;
    if (kartu.terbuka) setup.aturOffsetBawah(kartu.tinggi());
    else {
      aturOffsetUmum();
      rig.aturLayout(meja.susunUlang(), { langsung: true });
    }
  });

  const dariUrl = data.kategori.findIndex((k) => `#${k.id}` === location.hash);
  const bukaSemuaDariUrl = location.hash === "#semua"; // QR/tautan langsung ke daftar lengkap
  pilihKategori(Math.max(0, dariUrl));
  if (bukaSemuaDariUrl) bukaSemua(tombolSemua);
  window.addEventListener("hashchange", () => {
    if (location.hash === "#semua") return bukaSemua(tombolSemua);
    const i = data.kategori.findIndex((k) => `#${k.id}` === location.hash);
    if (i >= 0) {
      tutupSemua({ kembalikanFokus: false });
      pilihKategori(i);
    }
  });

  // Kompilasi shader sebelum layar pembuka hilang supaya tidak tersendat di frame pertama
  // (dibatasi 1,5 detik: di tab latar belakang compileAsync bisa menunggu frame yang tidak datang)
  await Promise.race([
    setup.renderer.compileAsync(setup.scene, setup.camera),
    new Promise((r) => setTimeout(r, 1500)),
  ]);
  setup.perbaruiBayangan();

  const sisa = MIN_PEMBUKA_MS - (performance.now() - mulai);
  setTimeout(() => {
    tutupPembuka();
    tampilkanPetunjuk();
  }, Math.max(0, sisa));

  // Akses dari console untuk pengujian & laporan performa (draw call, memori)
  window.__ruf = { setup, meja, rig, THREE };
}

utama().catch((err) => {
  console.error(err);
  pembukaGagal(
    /WebGL/i.test(String(err))
      ? "HP ini belum mendukung tampilan 3D (WebGL). Silakan lihat menu cetak di kasir."
      : "Menu 3D tidak bisa dimuat. Periksa koneksi internet, lalu muat ulang.",
  );
});
