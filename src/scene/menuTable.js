import * as THREE from "three";
import { tween, ease } from "../anim/tween.js";
import { buatModelMenu, buangModel } from "../models/index.js";
import { MEJA_Y } from "./setup.js";
import { majukanUap } from "../models/uap.js";

// Mengatur menu yang ada di atas meja: tata letak, transisi kategori (transformasi geser +
// skala + rotasi), putaran menu yang sedang difokus, dan penggantian model saat kustomisasi.

const gerakDikurangi = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Susun n menu zig-zag di sepanjang satu sumbu, bergantian kiri/kanan dari sumbu itu.
 *  - Layar potret (HP): sumbu = kedalaman meja (z), menu pertama paling belakang.
 *    Layar HP sempit; kalau disusun menyamping, menu jadi kecil sekali.
 *  - Layar lanskap: sumbu = panjang meja (x), menu pertama paling kiri.
 * Tiap menu punya posisi sumbu sendiri, jadi tidak ada yang tertutup menu lain.
 */
export function hitungTataLetak(menus, potret = window.innerWidth < window.innerHeight) {
  const n = menus.length;
  const jejak = Math.max(...menus.map((m) => m.userData.jejak));
  const tinggi = Math.max(...menus.map((m) => m.userData.tinggi));
  const jarak = jejak * 2 + 0.025; // jarak pusat-ke-pusat minimum
  const geser = n > 2 ? jarak * 0.7 : 0; // simpangan kiri/kanan dari sumbu
  const langkah = Math.sqrt(Math.max(jarak * jarak - geser * geser, (jarak * 0.6) ** 2));
  const pos = [];
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * langkah;
    const b = n > 2 ? (i % 2 === 0 ? -geser / 2 : geser / 2) : 0;
    pos.push(potret ? new THREE.Vector3(b, MEJA_Y, a) : new THREE.Vector3(a, MEJA_Y, b));
  }
  let lebar = 0, dalam = 0, radius = 0;
  for (const p of pos) {
    lebar = Math.max(lebar, Math.abs(p.x) + jejak);
    dalam = Math.max(dalam, Math.abs(p.z) + jejak);
    radius = Math.max(radius, Math.hypot(p.x, p.z) + jejak);
  }
  return { pos, lebar, dalam, tinggi, radius, potret };
}

export function buatMejaMenu(setup) {
  const { scene } = setup;
  const wadah = new THREE.Group();
  wadah.name = "menu-di-meja";
  scene.add(wadah);

  let menus = [];
  let difokus = null;
  let tataLetak = { pos: [], radius: 0.3 };

  // Putaran menu yang difokus (rotasi Y terus-menerus)
  setup.tiapFrame((dt) => {
    if (!difokus) return false;
    const kecepatan = gerakDikurangi() ? 0 : 0.55;
    if (kecepatan === 0) return false;
    difokus.userData.putar.rotation.y += dt * kecepatan;
    return true;
  });

  // Uap minuman panas bergerak terus selama ada cangkir panas yang terlihat. Bila hanya uap
  // yang bergerak (tidak ada tween/putaran), frame digambar ~30 kali per detik dan peta
  // bayangan tidak diperbarui (uap tidak membuat bayangan): hemat baterai HP.
  let jedaUap = 0;
  setup.tiapFrame((dt) => {
    if (gerakDikurangi()) return false;
    const ada = menus.some((m) => m.userData.uap && !m.userData.keluar && m.visible);
    if (!ada) return false;
    majukanUap(dt);
    jedaUap += dt;
    if (jedaUap >= 1 / 30) {
      jedaUap = 0;
      setup.mintaRender();
    }
    return false;
  });

  /**
   * Ganti isi meja. arah: +1 (tab ke kanan) / -1 (ke kiri) menentukan arah geser.
   * Menu lama: geser keluar + mengecil + berputar; menu baru: masuk dari sisi lain.
   */
  function tampilkan(items, arah = 1) {
    const kurang = gerakDikurangi();
    const dur = kurang ? 0.01 : 0.45;
    const lama = menus;
    lama.forEach((m, i) => {
      const x0 = m.position.x, ry0 = m.rotation.y, s0 = m.scale.x;
      m.userData.keluar = true;
      tween({
        durasi: dur,
        tunda: kurang ? 0 : i * 0.03,
        easing: ease.inCubic,
        update: (k) => {
          m.position.x = x0 - arah * 0.55 * k;
          m.rotation.y = ry0 - arah * 1.4 * k;
          m.scale.setScalar(THREE.MathUtils.lerp(s0, 0.15, k));
        },
        selesai: () => buangModel(m),
      });
    });

    menus = items.map((item) => buatModelMenu(item));
    tataLetak = hitungTataLetak(menus);
    menus.forEach((m, i) => {
      const p = tataLetak.pos[i];
      m.userData.posAsal = p.clone();
      m.userData.indeks = i;
      m.position.set(p.x + arah * 0.55, p.y, p.z);
      m.rotation.y = arah * 1.4;
      m.scale.setScalar(0.15);
      wadah.add(m);
      tween({
        durasi: kurang ? 0.01 : 0.7,
        tunda: kurang ? 0 : 0.18 + i * 0.06,
        easing: ease.outCubic,
        update: (k) => {
          m.position.x = THREE.MathUtils.lerp(p.x + arah * 0.55, p.x, k);
          m.rotation.y = THREE.MathUtils.lerp(arah * 1.4, 0, k);
        },
      });
      tween({
        durasi: kurang ? 0.01 : 0.7,
        tunda: kurang ? 0 : 0.18 + i * 0.06,
        easing: ease.outBack,
        update: (k) => m.scale.setScalar(THREE.MathUtils.lerp(0.15, 1, k)),
      });
    });
    setup.perbaruiBayangan();
    return tataLetak;
  }

  // Saat satu menu difokus, menu lain mengecil dan mundur ke tepi meja supaya tidak menghalangi
  // pandangan kamera (di layar potret menu tersusun ke belakang, jadi bisa saling menutupi).
  function minggir(m, ya) {
    const s0 = m.scale.x;
    const s1 = ya ? 0.001 : 1;
    const p0 = m.position.clone();
    const asal = m.userData.posAsal;
    const p1 = ya ? asal.clone().setY(MEJA_Y).add(new THREE.Vector3(Math.sign(asal.x || 1) * 0.12, 0, 0)) : asal;
    m.userData.minggir = ya;
    m.visible = true;
    tween({
      durasi: gerakDikurangi() ? 0.01 : 0.45,
      easing: ya ? ease.inCubic : ease.outBack,
      update: (k) => {
        m.scale.setScalar(Math.max(0.001, THREE.MathUtils.lerp(s0, s1, k)));
        m.position.lerpVectors(p0, p1, k);
      },
      selesai: () => (m.visible = !ya),
    });
  }

  function fokus(menu) {
    if (difokus && difokus !== menu) kembalikanPutaran(difokus);
    difokus = menu;
    for (const m of menus) {
      if (m.userData.keluar) continue;
      const harus = m !== menu;
      if (harus !== !!m.userData.minggir) minggir(m, harus);
    }
  }

  function lepasFokus() {
    if (difokus) kembalikanPutaran(difokus);
    difokus = null;
    for (const m of menus) if (m.userData.minggir && !m.userData.keluar) minggir(m, false);
  }

  function kembalikanPutaran(m) {
    const putar = m.userData.putar;
    const r0 = putar.rotation.y % (Math.PI * 2);
    const r1 = r0 > Math.PI ? Math.PI * 2 : 0;
    tween({
      durasi: 0.6,
      easing: ease.outCubic,
      update: (k) => (putar.rotation.y = THREE.MathUtils.lerp(r0, r1, k)),
      selesai: () => (putar.rotation.y = 0),
    });
  }

  /**
   * Ganti model satu menu (kustomisasi Hot/Ice/oat). Model lama mengecil sambil berputar,
   * model baru membesar dengan sedikit pantulan (outBack) di posisi yang sama.
   */
  function gantiModel(menuLama, opsi) {
    const item = menuLama.userData.item;
    const baru = buatModelMenu(item, opsi);
    const i = menus.indexOf(menuLama);
    if (i < 0) return menuLama;
    const kurang = gerakDikurangi();
    baru.position.copy(menuLama.position);
    baru.userData.posAsal = menuLama.userData.posAsal;
    baru.userData.indeks = i;
    baru.userData.putar.rotation.y = menuLama.userData.putar.rotation.y;
    baru.scale.setScalar(0.01);
    wadah.add(baru);
    menus[i] = baru;
    menuLama.userData.keluar = true;
    const putarLama = menuLama.userData.putar;
    const r0 = putarLama.rotation.y;
    tween({
      durasi: kurang ? 0.01 : 0.28,
      easing: ease.inCubic,
      update: (k) => {
        menuLama.scale.setScalar(1 - k * 0.99);
        putarLama.rotation.y = r0 + k * 1.2;
      },
      selesai: () => buangModel(menuLama),
    });
    tween({
      durasi: kurang ? 0.01 : 0.55,
      tunda: kurang ? 0 : 0.18,
      easing: ease.outBack,
      update: (k) => baru.scale.setScalar(Math.max(0.01, k)),
    });
    if (difokus === menuLama) difokus = baru;
    setup.perbaruiBayangan();
    return baru;
  }

  /** Hitung ulang tata letak (mis. HP diputar potret <-> lanskap) dan geser menu ke posisi baru. */
  function susunUlang() {
    const aktif = menus.filter((m) => !m.userData.keluar);
    if (!aktif.length) return tataLetak;
    const potret = window.innerWidth < window.innerHeight;
    if (potret === tataLetak.potret) return tataLetak;
    tataLetak = hitungTataLetak(aktif, potret);
    aktif.forEach((m, i) => {
      const dari = m.position.clone();
      const ke = tataLetak.pos[i];
      m.userData.posAsal = ke.clone();
      tween({ durasi: gerakDikurangi() ? 0.01 : 0.5, update: (k) => m.position.lerpVectors(dari, ke, k) });
    });
    return tataLetak;
  }

  return {
    tampilkan,
    susunUlang,
    fokus,
    lepasFokus,
    gantiModel,
    get menus() {
      return menus;
    },
    get tataLetak() {
      return tataLetak;
    },
    get proxies() {
      return menus.filter((m) => !m.userData.keluar && !m.userData.minggir).map((m) => m.userData.proxy);
    },
  };
}
