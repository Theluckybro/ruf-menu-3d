import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { materialBersama, materialWarna } from "../scene/materials.js";
import { aturBayangan } from "./util.js";
import { buatCroissant, buatSpaghetti, buatNasiGoreng, buatToast, buatParmigiana, buatMixPlatter, buatBananaFry } from "./food.js";

// Piring keramik putih bertepi lebar (foto 26-27), Ø24 cm, cekung dangkal.
// Croissant disajikan di nampan kayu kecil berlapis kertas roti, seperti di etalase (foto 17).
// Piring lonjong putih (foto 2026-12-02/03, diukur langsung): 25 x 15 cm, cekung tanpa bibir lebar.
// Dibuat dari LatheGeometry bulat lalu diskalakan tak seragam (x, z) menjadi elips.
// Piring oval stainless Mix Platter (foto 2026-12-02/01-02): ±23 x 16 cm (perkiraan dari lebar
// kentang di foto, belum diukur), dinding miring, bibir datar; dialasi kertas bermotif RUF.

const SEG = 48;
let geoPiring = null;
let geoNampan = null;
let geoKertas = null;
let geoLonjong = null;

export const PIRING = { r: 0.12, yIsi: 0.007 };
export const PIRING_LONJONG = { a: 0.125, b: 0.075, yIsi: 0.006 };
export const PIRING_STAINLESS = { a: 0.115, b: 0.08, yIsi: 0.0018 };
let geoStainless = null;
let geoKertasRuf = null;

/** Profil piring stainless (jari-jari 0,115 sebelum diskalakan): pelat logam tipis 1,2 mm. */
function profilStainless() {
  return [
    [0, 0], [0.084, 0], [0.088, 0.001], [0.097, 0.014], [0.1, 0.0165], [0.114, 0.0175],
    [0.1158, 0.0186], [0.114, 0.0197], [0.1, 0.0187], [0.096, 0.016], [0.087, 0.0022],
    [0.083, 0.0012], [0, 0.0012],
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

/** Tinggi permukaan dalam piring stainless pada jarak "bulat" rr (sebelum diskalakan). */
function tinggiDalamStainless(rr) {
  if (rr < 0.084) return 0.0012;
  if (rr < 0.097) return THREE.MathUtils.lerp(0.0012, 0.016, (rr - 0.084) / 0.013);
  return 0.0204; // di atas bibir piring (0,0197) supaya bibir tidak menembus kertas
}

/**
 * Kertas alas persegi 16 cm, diletakkan serong. Verteksnya dinaikkan mengikuti dasar, dinding,
 * dan bibir piring, jadi kertas tampak menekuk di dinding piring (seperti di foto).
 */
function geoKertasAlas() {
  const { a, b } = PIRING_STAINLESS;
  const geo = new THREE.PlaneGeometry(0.16, 0.16, 36, 36).rotateX(-Math.PI / 2).rotateY(0.62);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const rr = Math.hypot(x / a, z / b) * 0.115;
    let y = tinggiDalamStainless(rr) + 0.0006;
    if (rr > 0.1158) y -= (rr - 0.1158) * 0.35; // ujung kertas yang keluar dari piring sedikit turun
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

function profilPiring() {
  return [
    [0, 0.003], [0.062, 0.003], [0.066, 0], [0.071, 0], [0.074, 0.003],
    [0.112, 0.017], [0.12, 0.02], [0.121, 0.0215], [0.119, 0.0225],
    [0.088, 0.0145], [0.072, 0.0085], [0.06, 0.007], [0, 0.007],
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

/** Profil piring lonjong sebelum diskalakan (jari-jari 0,12): dasar datar, dinding melengkung naik. */
function profilLonjong() {
  return [
    [0, 0.0025], [0.07, 0.0025], [0.074, 0], [0.08, 0], [0.084, 0.003],
    [0.104, 0.011], [0.116, 0.018], [0.12, 0.0215], [0.1195, 0.0228], [0.117, 0.0222],
    [0.1, 0.0125], [0.085, 0.0068], [0.07, 0.006], [0, 0.006],
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

/**
 * Jari-jari "ternormalisasi" titik (x, z) terhadap bagian dalam piring yang boleh ditempati
 * makanan: > 1 berarti titik itu sudah naik ke dinding/bibir piring dan bisa menembus keluar.
 * Batas diambil sedikit melewati dasar datar tiap profil (lihat profilPiring/profilLonjong/profilStainless).
 */
function elips(ax, bz) {
  const f = (x, z) => Math.hypot(x / ax, z / bz);
  f.ax = ax; // setengah lebar area isi di x dan z (dipakai untuk komponen besar)
  f.bz = bz;
  return f;
}
const BATAS_ISI = {
  bulat: elips(0.078, 0.078),
  lonjong: elips(PIRING_LONJONG.a * (0.092 / 0.12), PIRING_LONJONG.b * (0.092 / 0.12)),
  stainless: elips(PIRING_STAINLESS.a * (0.09 / 0.115), PIRING_STAINLESS.b * (0.09 / 0.115)),
};

/**
 * Geseran satu sumbu supaya rentang [min, max] masuk ke [-L, L]. Bila komponen lebih lebar
 * dari area, jangan didorong ke satu sisi (sisi lain malah keluar): cukup ketengahkan.
 */
function geserSumbu(min, max, L) {
  const keluarMax = max > L, keluarMin = min < -L;
  if (keluarMax && keluarMin) return -(min + max) / 2;
  if (keluarMax) return Math.max(L - max, -L - min);
  if (keluarMin) return Math.min(-L - min, L - max);
  return 0;
}

const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _rel = new THREE.Matrix4();
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _box = new THREE.Box3();

/** Titik sudut bounding box geometri setelah matriks `mat`; kembalikan sudut terjauh menurut `batas`. */
function sudutTerjauh(geo, mat, batas) {
  geo.boundingBox ?? geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  let k = 0, x = 0, z = 0;
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(mat);
    const r = batas(_v.x, _v.z);
    if (r > k) { k = r; x = _v.x; z = _v.z; }
  }
  return { k, x, z };
}

/**
 * Geser komponen makanan yang ujungnya keluar dari dasar piring ke arah tengah, supaya tidak
 * menembus dinding piring (terlihat dari sudut rendah). InstancedMesh (kentang, slaw, taburan)
 * digeser per instance; mesh biasa (roti, ayam) digeser utuh. Dijalankan sekali saat model dibuat.
 */
function rapikanIsi(g, isi, batas) {
  g.updateMatrixWorld(true);
  _mi.copy(g.matrixWorld).invert();
  isi.traverse((o) => {
    if (!o.isInstancedMesh) return;
    _rel.multiplyMatrices(_mi, o.matrixWorld); // mesh -> ruang piring
    {
      let ubah = false;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, _m);
        const t = sudutTerjauh(o.geometry, _m.premultiply(_rel), batas);
        if (t.k <= 1) continue;
        // geseran di ruang piring yang membawa sudut terjauh tepat ke batas
        _d.set(t.x * (1 / t.k - 1), 0, t.z * (1 / t.k - 1));
        // ubah ke ruang lokal mesh (hanya bagian linear matriks)
        _d.applyMatrix3(new THREE.Matrix3().setFromMatrix4(_rel).invert());
        o.getMatrixAt(i, _m);
        _m.elements[12] += _d.x; _m.elements[14] += _d.z;
        o.setMatrixAt(i, _m);
        ubah = true;
      }
      if (ubah) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); }
    }
  });
  // Komponen biasa (roti, ayam + mozzarella dari GLB) digeser utuh per anak langsung `isi`,
  // supaya bagian-bagiannya tidak terpisah.
  for (const anak of isi.children) {
    let adaInstance = false;
    anak.traverse((o) => { if (o.isInstancedMesh) adaInstance = true; });
    if (adaInstance) continue;
    _box.setFromObject(anak); // g belum punya induk, jadi ruang dunia = ruang piring
    if (_box.isEmpty()) continue;
    _d.set(geserSumbu(_box.min.x, _box.max.x, batas.ax), 0, geserSumbu(_box.min.z, _box.max.z, batas.bz));
    if (_d.x === 0 && _d.z === 0) continue;
    _d.applyMatrix3(new THREE.Matrix3().setFromMatrix4(isi.matrixWorld).invert()); // ke ruang `isi`
    anak.position.x += _d.x;
    anak.position.z += _d.z;
    anak.updateMatrixWorld(true);
  }
}

const ISI = {
  croissant: buatCroissant,
  spaghetti: buatSpaghetti,
  "nasi-goreng": buatNasiGoreng,
  toast: buatToast,
  parmigiana: buatParmigiana,
  "mix-platter": buatMixPlatter,
  "banana-fry": buatBananaFry,
};

export function buatPiring(spec) {
  const m = materialBersama();
  const g = new THREE.Group();
  g.name = "piring";
  let yIsi;
  if (spec.nampan) {
    geoNampan ??= new RoundedBoxGeometry(0.19, 0.014, 0.13, 2, 0.005);
    geoKertas ??= new THREE.PlaneGeometry(0.15, 0.11).rotateX(-Math.PI / 2);
    const nampan = new THREE.Mesh(geoNampan, m.kayuNampan);
    nampan.position.y = 0.007;
    const kertas = new THREE.Mesh(geoKertas, materialWarna("#f4efe4", { roughness: 0.9 }));
    kertas.position.y = 0.0142;
    kertas.rotation.y = 0.12;
    g.add(nampan, kertas);
    yIsi = 0.0145;
    g.userData.jejak = 0.11;
  } else if (spec.piring === "stainless") {
    const { a, b } = PIRING_STAINLESS;
    geoStainless ??= new THREE.LatheGeometry(profilStainless(), 64).scale(1, 1, b / a);
    geoKertasRuf ??= geoKertasAlas();
    g.add(new THREE.Mesh(geoStainless, m.stainless), new THREE.Mesh(geoKertasRuf, m.kertasRuf));
    yIsi = PIRING_STAINLESS.yIsi;
    g.userData.jejak = a + 0.005;
    g.userData.jejakZ = b + 0.005;
  } else if (spec.piring === "lonjong") {
    const { a, b } = PIRING_LONJONG;
    // sumbu panjang di x (menghadap kamera), skala normal ikut dikoreksi oleh BufferGeometry.scale
    geoLonjong ??= new THREE.LatheGeometry(profilLonjong(), 64).scale(a / 0.12, 1, b / 0.12);
    g.add(new THREE.Mesh(geoLonjong, m.keramikPutih));
    yIsi = PIRING_LONJONG.yIsi;
    g.userData.jejak = a + 0.005;
    g.userData.jejakZ = b + 0.005;
  } else {
    geoPiring ??= new THREE.LatheGeometry(profilPiring(), SEG);
    g.add(new THREE.Mesh(geoPiring, m.keramikPutih));
    yIsi = PIRING.yIsi;
    g.userData.jejak = PIRING.r + 0.005;
  }
  const isi = ISI[spec.isi]?.();
  if (isi) {
    isi.position.y = yIsi;
    if (spec.piring === "lonjong" && !isi.userData.skalaLonjong) {
      // porsi yang dirancang untuk piring bulat diperkecil agar muat di sisi pendek (15 cm)
      isi.scale.setScalar(0.85);
      isi.position.x = -0.012;
    }
    g.add(isi);
    const jenis = spec.nampan ? null : spec.piring === "lonjong" ? "lonjong" : spec.piring === "stainless" ? "stainless" : "bulat";
    if (jenis) rapikanIsi(g, isi, BATAS_ISI[jenis]);
    g.userData.isi = isi; // komponen makanan dijatuhkan satu per satu saat animasi penyajian
  }
  aturBayangan(g, true, true);
  g.userData.tinggi = yIsi + (isi?.userData.tinggi ?? 0.03);
  return g;
}
