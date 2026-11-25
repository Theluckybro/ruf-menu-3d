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
import {
  pasangLogo, tutupPembuka, pembukaGagal, tampilkanPetunjuk,
  buatTab, isiDaftar, tampilkanBawah, tinggiBawah, buatKartu,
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
      if (menu === menuFokus) return;
      const j = meja.menus.indexOf(menu);
      bukaMenu(menu, null);
      chip[j]?.blur();
    },
    saatKetukKosong: () => {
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
  pilihKategori(Math.max(0, dariUrl));
  window.addEventListener("hashchange", () => {
    const i = data.kategori.findIndex((k) => `#${k.id}` === location.hash);
    if (i >= 0) pilihKategori(i);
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
