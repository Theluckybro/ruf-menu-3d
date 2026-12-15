import * as THREE from "three";
import { buatGelas, warnaLapisan } from "./glass.js";
import { buatCangkir } from "./cup.js";
import { buatPiring } from "./plate.js";
import { materialBersama } from "../scene/materials.js";

// Pabrik model: menu.json -> Object3D. Satu-satunya tempat yang perlu diubah saat model
// prosedural diganti file .glb dari Blender (mis. pakai GLTFLoader di sini, kunci = item.id).

/** Pilihan awal menu (Hot/Ice pertama di daftar, tanpa oat, dengan es normal). */
export function pilihanAwal(item) {
  return { suhu: item.pilihan?.suhu?.[0] ?? null, oat: false, es: true };
}

/** Warna rata-rata cairan (untuk minuman es yang dipesan panas). */
function warnaRata(lapisan, opsi) {
  // lapisan rasa (matcha, espresso, coklat) diberi bobot lebih besar daripada susu,
  // karena warnanya yang mendominasi saat semua diaduk panas
  const ls = warnaLapisan(lapisan, opsi).filter((l) => !/krim|cream/.test(l.nama));
  const bobot = (l) => l.t * (/susu/.test(l.nama) ? 1 : 2.5);
  const total = ls.reduce((s, l) => s + bobot(l), 0) || 1;
  const c = new THREE.Color(0, 0, 0);
  for (const l of ls) c.add(l.c.clone().multiplyScalar(bobot(l) / total));
  return `#${c.getHexString()}`;
}

function modelInti(item, opsi) {
  const spec = item.model;
  if (spec.jenis === "gelas") {
    if (opsi.suhu === "hot" && !spec.pendek) {
      // minuman yang bisa panas disajikan di cangkir keramik
      const adaKrim = spec.lapisan.some((l) => /krim|cream/.test(l.nama));
      return buatCangkir({ permukaan: warnaRata(spec.lapisan, opsi), latteArt: !adaKrim, busa: false });
    }
    return buatGelas(spec, opsi);
  }
  if (spec.jenis === "cangkir") {
    const permukaan = opsi.oat ? `#${new THREE.Color(spec.permukaan).lerp(new THREE.Color("#dcc59c"), 0.3).getHexString()}` : spec.permukaan;
    if (opsi.suhu === "ice") {
      // cappuccino es: gelas berisi susu + espresso
      return buatGelas({ jenis: "gelas", es: true, lapisan: [
        { nama: "susu", warna: "#f3ede2", t: 0.5 },
        { nama: "espresso", warna: "#5a3420", t: 0.2 },
      ] }, opsi);
    }
    return buatCangkir({ ...spec, permukaan });
  }
  if (spec.jenis === "piring") return buatPiring(spec);
  throw new Error(`Jenis model tidak dikenal: ${spec.jenis}`);
}

let geoBlob = null;
let geoProxy = null;

/**
 * Bungkus model dengan:
 *  - bayangan kontak (blob) murah di bawahnya
 *  - proxy silinder tak terlihat untuk raycasting (lebih ringan & stabil daripada mesh asli)
 * Hasil: Group "menu" dengan child "putar" (yang diputar saat fokus).
 */
export function buatModelMenu(item, opsi = pilihanAwal(item)) {
  const m = materialBersama();
  const inti = modelInti(item, opsi);
  const { tinggi, jejak } = inti.userData;
  const jejakZ = inti.userData.jejakZ ?? jejak; // piring lonjong: jejak elips

  const menu = new THREE.Group();
  menu.name = `menu:${item.id}`;
  const putar = new THREE.Group();
  putar.name = "putar";
  putar.add(inti);
  menu.add(putar);

  geoBlob ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const blob = new THREE.Mesh(geoBlob, m.blob);
  blob.scale.set(jejak * 2.6, 1, jejakZ * 2.6);
  blob.position.y = 0.0006;
  blob.renderOrder = -1;
  menu.add(blob);

  geoProxy ??= new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0);
  const proxy = new THREE.Mesh(geoProxy, m.proxy);
  proxy.scale.set(jejak, tinggi + 0.01, jejakZ);
  proxy.userData.menu = menu;
  menu.add(proxy);

  menu.userData = { item, opsi, tinggi, jejak, proxy, putar, inti, uap: inti.userData.uap ?? null };
  return menu;
}

/** Bebaskan geometri/material yang dibuat khusus untuk satu model (bukan yang di-cache). */
export function buangModel(menu) {
  menu.traverse((o) => {
    if (o.isMesh && o.name.startsWith("cairan")) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  menu.removeFromParent();
}
